export interface ParsedShareTarget {
  name: string;
  lat: number | null;
  lng: number | null;
  sourceUrl: string;
  notes: string;
  rawText: string;
}

function isValidCoordPair(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

export function extractCoordsFromTextOrUrl(raw: string): { lat: number; lng: number } | null {
  if (!raw) return null;

  // Google Maps !3d<lat>!4d<lng> (actual place pin, preferred over viewport @lat,lng)
  const bangMatch = raw.match(/!3d(-?\d{1,2}\.\d{3,})!4d(-?\d{1,3}\.\d{3,})/);
  if (bangMatch) {
    const lat = Number(bangMatch[1]);
    const lng = Number(bangMatch[2]);
    if (isValidCoordPair(lat, lng)) return { lat, lng };
  }

  // Google Maps @lat,lng,zoom
  const atMatch = raw.match(/@(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidCoordPair(lat, lng)) return { lat, lng };
  }

  // Apple Maps / Google Maps query params: ll=lat,lng or q=lat,lng or query=lat,lng
  const paramMatch = raw.match(/[?&](?:ll|q|query|destination|center)=(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/i);
  if (paramMatch) {
    const lat = Number(paramMatch[1]);
    const lng = Number(paramMatch[2]);
    if (isValidCoordPair(lat, lng)) return { lat, lng };
  }

  // OpenStreetMap #map=zoom/lat/lng
  const osmMatch = raw.match(/#map=\d+\/(-?\d{1,2}\.\d{3,})\/(-?\d{1,3}\.\d{3,})/);
  if (osmMatch) {
    const lat = Number(osmMatch[1]);
    const lng = Number(osmMatch[2]);
    if (isValidCoordPair(lat, lng)) return { lat, lng };
  }

  // Bare coordinate pair in text
  const bareMatch = raw.match(/(?:^|[\s(])(-?\d{1,2}\.\d{4,})\s*,\s*(-?\d{1,3}\.\d{4,})(?:$|[\s),])/);
  if (bareMatch) {
    const lat = Number(bareMatch[1]);
    const lng = Number(bareMatch[2]);
    if (isValidCoordPair(lat, lng)) return { lat, lng };
  }

  return null;
}

function extractUrlFromText(text: string): string {
  const m = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/i);
  return m ? m[0] : '';
}

function extractPlaceNameFromMapsUrl(urlStr: string): string {
  if (!urlStr) return '';
  try {
    const u = new URL(urlStr);
    // Google Maps: /maps/place/Place+Name/@lat,lng
    const placeMatch = u.pathname.match(/\/maps\/place\/([^/]+)/i);
    if (placeMatch?.[1]) {
      return decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
    }
    const qParam = u.searchParams.get('q') || u.searchParams.get('query');
    if (qParam && !/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(qParam.trim())) {
      return qParam.trim();
    }
  } catch {
    // Ignore malformed URLs
  }
  return '';
}

export function parseShareTargetPayload(params: {
  shareTitle?: string;
  shareText?: string;
  shareUrl?: string;
}): ParsedShareTarget | null {
  const title = (params.shareTitle || '').trim();
  const text = (params.shareText || '').trim();
  const explicitUrl = (params.shareUrl || '').trim();

  if (!title && !text && !explicitUrl) return null;

  const sourceUrl = explicitUrl || extractUrlFromText(text) || extractUrlFromText(title);
  const combined = `${explicitUrl}\n${text}\n${title}`;
  const coords = extractCoordsFromTextOrUrl(combined);

  const cleanedText = text
    .replace(/https?:\/\/[^\s]+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const fromUrlName = extractPlaceNameFromMapsUrl(sourceUrl);
  const cleanTitle = title.replace(/\s*[-–|]\s*Google\s*Maps\s*$/i, '').trim();

  const name =
    cleanTitle ||
    fromUrlName ||
    (cleanedText.length > 0 ? cleanedText.slice(0, 80) : '') ||
    (coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'Shared Place');

  const noteParts: string[] = [];
  if (cleanedText && cleanedText !== name) noteParts.push(cleanedText);
  if (sourceUrl) noteParts.push(`🔗 ${sourceUrl}`);

  return {
    name,
    lat: coords ? Number(coords.lat.toFixed(6)) : null,
    lng: coords ? Number(coords.lng.toFixed(6)) : null,
    sourceUrl,
    notes: noteParts.join('\n'),
    rawText: [title, text, explicitUrl].filter(Boolean).join(' · '),
  };
}
