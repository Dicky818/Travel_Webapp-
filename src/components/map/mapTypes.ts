import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import type { MutableRefObject } from 'react';
import type { AirportRecord } from '../../services/airportService';
import type { LiveAdsbAircraft } from '../../services/aviationApi';
import type { OsmPoi, StationPlatformsAndLinesResult } from '../../services/osmPoiApi';
import type {
  AdsbStatus,
  CachedRouteEntry,
  FocusTarget,
  GourmetItem,
  LangCode,
  NationwideRailToggles,
  PhotoFootprint,
  Stop,
  Trip,
} from '../../types/travel';
import type { FlightArcInput } from '../../utils/mapStyleBuilder';
import type { MapLibreNamespace } from './mapConstants';

export type MapDetailPayload =
  | {
      kind: 'stop';
      dayIndex: number;
      stopIndex: number;
      stop: Stop;
    }
  | {
      kind: 'gourmet';
      item: GourmetItem;
    }
  | {
      kind: 'photo';
      photo: PhotoFootprint;
    }
  | {
      kind: 'osm';
      poi: OsmPoi;
      stationInfo?: StationPlatformsAndLinesResult;
    }
  | {
      kind: 'airport';
      airport: AirportRecord;
    }
  | {
      kind: 'radar_aircraft';
      aircraft: LiveAdsbAircraft;
    };

export interface RailHighlightStop {
  id?: string;
  name: string;
  jpName?: string;
  enName?: string;
  operator?: string;
  network?: string;
  lines?: string[];
  lat: number;
  lng: number;
}

export interface RailHighlightPayload {
  id?: string;
  name?: string;
  operator?: string;
  color?: string;
  segments?: Array<Array<[number, number]>>;
  stops?: RailHighlightStop[];
  bb?: [number, number, number, number];
}

export interface MapAdsbStatusPayload extends AdsbStatus {
  retryAfterSec?: number;
}

export interface FlyToOptions {
  animate?: boolean;
  duration?: number;
}

export interface FitBoundsOptions {
  padding?: number | [number, number];
  maxZoom?: number;
  animate?: boolean;
}

export type PendingViewport =
  | { type: 'globe' }
  | { type: 'flyTo'; lat: number; lng: number; zoom: number; options: FlyToOptions }
  | { type: 'bounds'; points: Array<[number, number]>; options: FitBoundsOptions };

export interface MapFocusTarget extends FocusTarget {
  bounds?: Array<[number, number]>;
}

export interface OpenDetailPopupFn {
  (
    lngLat: [number, number] | { lng: number; lat: number },
    html: string,
    detailKey?: string,
    isStationPoi?: boolean,
    poiObj?: OsmPoi | null,
  ): void;
}

export interface MapSharedRefs {
  mapRef: MutableRefObject<MapLibreMap | null>;
  maplibreglRef: MutableRefObject<MapLibreNamespace | null>;
  containerRef: MutableRefObject<HTMLDivElement | null>;
  styleReadyRef: MutableRefObject<boolean>;
  detailRegistryRef: MutableRefObject<Map<string, MapDetailPayload>>;
  pickModeRef: MutableRefObject<boolean>;
  measureModeRef: MutableRefObject<boolean>;
  langRef: MutableRefObject<LangCode>;
  onOpenDetailRef: MutableRefObject<((payload: MapDetailPayload) => void) | undefined>;
}

export interface JapanMapCanvasProps {
  lang: LangCode;
  trip: Trip | null | undefined;
  activeDayIndex: number;
  selectedStopId: string;
  focusTarget: MapFocusTarget | null;
  gourmetList: GourmetItem[];
  ratesFromHkd: Record<string, number>;
  pickMode: boolean;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  onCancelPick?: () => void;
  onSelectStop?: (stopId: string) => void;
  onOpenDetail?: (payload: MapDetailPayload) => void;
  showGlobalAirports?: boolean;
  onToggleGlobalAirports?: (on: boolean) => void;
  showAdsbRadar?: boolean;
  onToggleAdsbRadar?: (on: boolean) => void;
  adsbRefreshNonce?: number;
  onAdsbStatusChange?: (status: MapAdsbStatusPayload) => void;
  showFlightArcs?: boolean;
  onToggleFlightArcs?: (on: boolean) => void;
  previewFlightArc?: FlightArcInput | null;
  globeMode?: boolean;
  onToggleGlobeMode?: (on: boolean) => void;
  showVisitedCountries?: boolean;
  onToggleVisitedCountries?: (on: boolean) => void;
  visitedCountryCodes?: string[];
  plannedCountryCodes?: string[];
  replayActive?: boolean;
  onToggleReplay?: (active: boolean) => void;
  onNotify?: (msg: string) => void;
  nationwideRailToggles: NationwideRailToggles;
  onToggleNationwideRailLayer?: (catId: string) => void;
  onSetAllNationwideRailLayers?: (on: boolean) => void;
  selectedRailHighlight: RailHighlightPayload | null;
  realRoutesByLegKey?: Record<string, CachedRouteEntry>;
  onVisibleDayIndicesChange?: (indices: number[]) => void;
  onOpenRailTab?: () => void;
  isVisible?: boolean;
  resolvedTheme?: 'light' | 'dark';
}

export type MarkerListRef = MutableRefObject<Marker[]>;
