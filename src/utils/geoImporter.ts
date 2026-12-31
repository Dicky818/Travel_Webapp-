import type { Position } from 'geojson';
import type { Stop } from '../types/travel';
import { haversineKm } from './geo';

const MAX_TRACK_POINTS = 1200;

export type GeoImportFormat = 'kml' | 'kmz' | 'gpx';

export type InferredStopCategory = 'hotel' | 'food' | 'transit' | 'onsen' | 'shopping' | 'sight';

export interface ImportedGeoTrack {
  id: string;
  name: string;
  format: GeoImportFormat;
  color: string;
  distanceKm: number;
  points: Array<[number, number]>;
}

export interface ParsedGeoFileResult {
  format: GeoImportFormat;
  fileName: string;
  stops: Stop[];
  tracks: ImportedGeoTrack[];
}

function stripHtmlTags(raw: unknown): string {
  if (!raw) return '';
  return String(raw)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferStopCategory(name = '', desc = ''): InferredStopCategory {
  const text = `${name} ${desc}`.toLowerCase();
  if (/hotel|inn|hostel|ryokan|resort|民宿|酒店|飯店|ホテル|旅館|숙소|호텔/.test(text)) {
    return 'hotel';
  }
  if (/ramen|sushi|cafe|coffee|restaurant|bar|izakaya|bakery|食|餐|拉麵|壽司|咖啡|居酒屋|ラーメン|寿司|カフェ|맛집|식당|카페/.test(text)) {
    return 'food';
  }
  if (/station|airport|terminal|bus|ferry|port|站|機場|駅|空港|역|공항/.test(text)) {
    return 'transit';
  }
  if (/onsen|spa|hot spring|sento|溫泉|温泉|湯|온천/.test(text)) {
    return 'onsen';
  }
  if (/shop|mall|market|don quijote|uniqlo|store|outlet|買|藥妝|商場|市場|ショッピング|市場|쇼핑/.test(text)) {
    return 'shopping';
  }
  return 'sight';
}

function downsamplePoints(
  points: Array<[number, number]>,
  maxPts = MAX_TRACK_POINTS,
): Array<[number, number]> {
  if (points.length <= maxPts) return points;
  const sampled: Array<[number, number]> = [points[0]];
  const step = (points.length - 1) / (maxPts - 1);
  for (let i = 1; i < maxPts - 1; i += 1) {
    sampled.push(points[Math.round(i * step)]);
  }
  sampled.push(points[points.length - 1]);
  return sampled;
}

function computeTrackDistanceKm(points: Array<[number, number]>): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineKm(points[i - 1], points[i]);
  }
  return Number(total.toFixed(2));
}

function normalizeColor(rawColor: unknown): string {
  if (!rawColor || typeof rawColor !== 'string') return '#0ea5e9';
  const trimmed = rawColor.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) return trimmed;
  return '#0ea5e9';
}

function isValidCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

/**
 * Parse a KML, KMZ, or GPX File strictly client-side using lazy-loaded
 * @tmcw/togeojson and (for .kmz) fflate.
 */
export async function parseGeoFile(file: File | null | undefined): Promise<ParsedGeoFileResult> {
  if (!file || !file.name) {
    throw new Error('Missing file');
  }

  const fileName = String(file.name);
  const extMatch = fileName.toLowerCase().match(/\.(kml|kmz|gpx)$/);
  if (!extMatch) {
    throw new Error('Unsupported format. Please select a .kml, .kmz, or .gpx file.');
  }
  const format = extMatch[1] as GeoImportFormat;

  let xmlText = '';
  if (format === 'kmz') {
    const { unzipSync, strFromU8 } = await import('fflate');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const archive = unzipSync(bytes);
    const kmlKeys = Object.keys(archive).filter((k) => k.toLowerCase().endsWith('.kml'));
    if (kmlKeys.length === 0) {
      throw new Error('No KML file found inside KMZ archive.');
    }
    const preferred = kmlKeys.find((k) => k.toLowerCase() === 'doc.kml') || kmlKeys[0];
    xmlText = strFromU8(archive[preferred]);
  } else {
    xmlText = await file.text();
  }

  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  if (xmlDoc.querySelector('parsererror')) {
    throw new Error('Invalid XML structure in uploaded file.');
  }

  const { kml, gpx } = await import('@tmcw/togeojson');
  const geojson = format === 'gpx' ? gpx(xmlDoc) : kml(xmlDoc);
  const features = Array.isArray(geojson?.features) ? geojson.features : [];

  const stops: Stop[] = [];
  const tracks: ImportedGeoTrack[] = [];
  const now = Date.now();

  const pushPoint = (
    coords: Position | unknown,
    props: Record<string, unknown>,
    fallbackIdx: number | string,
  ): void => {
    if (!Array.isArray(coords) || coords.length < 2) return;
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!isValidCoord(lat, lng)) return;
    const name = stripHtmlTags(props?.name || props?.title || '').slice(0, 120) || `Point ${fallbackIdx}`;
    const notes = stripHtmlTags(props?.description || props?.desc || props?.cmt || '').slice(0, 240);
    stops.push({
      id: `geo_${now}_${stops.length}_${Math.random().toString(36).slice(2, 5)}`,
      name,
      category: inferStopCategory(name, notes),
      time: '10:00',
      stayMin: 60,
      estJpy: 0,
      bookingCode: '',
      notes,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      modeFromPrev: 'rail',
    });
  };

  const pushLine = (
    rawCoords: Position[] | unknown,
    props: Record<string, unknown>,
    fallbackIdx: number | string,
  ): void => {
    if (!Array.isArray(rawCoords)) return;
    const rawPoints: Array<[number, number]> = rawCoords
      .map((c): [number, number] | null => {
        if (!Array.isArray(c) || c.length < 2) return null;
        const lng = Number(c[0]);
        const lat = Number(c[1]);
        return isValidCoord(lat, lng) ? [Number(lat.toFixed(5)), Number(lng.toFixed(5))] : null;
      })
      .filter((pt): pt is [number, number] => pt !== null);
    if (rawPoints.length < 2) return;

    const points = downsamplePoints(rawPoints, MAX_TRACK_POINTS);
    const name = stripHtmlTags(props?.name || props?.title || '').slice(0, 100) || `Track ${fallbackIdx}`;
    tracks.push({
      id: `trk_${now}_${tracks.length}_${Math.random().toString(36).slice(2, 5)}`,
      name,
      format,
      color: normalizeColor(props?.stroke),
      distanceKm: computeTrackDistanceKm(rawPoints),
      points,
    });
  };

  features.forEach((feat, idx) => {
    const geom = feat?.geometry;
    if (!geom || !geom.type) return;
    const props = (feat?.properties || {}) as Record<string, unknown>;

    if (geom.type === 'Point') {
      pushPoint(geom.coordinates, props, idx + 1);
    } else if (geom.type === 'MultiPoint' && Array.isArray(geom.coordinates)) {
      geom.coordinates.forEach((pt, subIdx) => pushPoint(pt, props, `${idx + 1}-${subIdx + 1}`));
    } else if (geom.type === 'LineString') {
      pushLine(geom.coordinates, props, idx + 1);
    } else if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
      geom.coordinates.forEach((ln, subIdx) => pushLine(ln, props, `${idx + 1}-${subIdx + 1}`));
    }
  });

  return {
    format,
    fileName,
    stops,
    tracks,
  };
}
