import { useId, type ComponentType } from 'react';
import {
  BedDouble,
  Building2,
  Camera,
  Car,
  Castle,
  Coffee,
  Compass,
  Fish,
  Landmark,
  Mountain,
  Palette,
  Palmtree,
  Plane,
  Ship,
  ShoppingBag,
  Soup,
  Star,
  Store,
  Ticket,
  TowerControl,
  TrainFront,
  Trees,
  Trophy,
  Umbrella,
  Utensils,
  Waypoints,
  Wine,
  Zap,
} from 'lucide-react';
import type { StampShape } from '../types/travel';
import type { AnyStamp, StampIconId } from '../utils/passportEngine';

interface GlyphIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

type StampIconComponent = ComponentType<GlyphIconProps>;

function ToriiGlyph({ size = 24, color = 'currentColor' }: GlyphIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6.5c4.5 1.5 13.5 1.5 18 0" />
      <path d="M5 10.5h14" />
      <path d="M7.5 7.5V20" />
      <path d="M16.5 7.5V20" />
      <path d="M12 7.5v3" />
    </svg>
  );
}

function TempleGlyph({ size = 24, color = 'currentColor' }: GlyphIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l6 4H6l6-4z" />
      <path d="M4 11h16" />
      <path d="M6 11v8M10 11v8M14 11v8M18 11v8" />
      <path d="M3 19h18" />
    </svg>
  );
}

const ICON_COMPONENTS: Record<StampIconId, StampIconComponent> = {
  landmark: Landmark,
  shrine: ToriiGlyph,
  temple: TempleGlyph,
  castle: Castle,
  tower: TowerControl,
  mountain: Mountain,
  beach: Umbrella,
  island: Palmtree,
  park: Trees,
  city: Building2,
  bridge: Waypoints,
  museum: Landmark,
  art: Palette,
  food: Utensils,
  ramen: Soup,
  sushi: Fish,
  coffee: Coffee,
  market: Store,
  wine: Wine,
  shopping: ShoppingBag,
  hotel: BedDouble,
  train: TrainFront,
  shinkansen: Zap,
  plane: Plane,
  airport: TowerControl,
  ship: Ship,
  car: Car,
  stadium: Trophy,
  camera: Camera,
  ticket: Ticket,
  star: Star,
  compass: Compass,
};

const ICON_LOOKUP: Readonly<Record<string, StampIconComponent>> = ICON_COMPONENTS;

export interface StampGlyphProps {
  iconId?: StampIconId | string;
  size?: number;
  color?: string;
}

export function StampGlyph({ iconId = 'landmark', size = 22, color = 'currentColor' }: StampGlyphProps) {
  const IconComp = ICON_LOOKUP[iconId] || Landmark;
  return <IconComp size={size} color={color} strokeWidth={2.1} />;
}

export interface PassportStampLike {
  shape?: StampShape | string;
  inkColor?: string;
  country?: unknown;
  date?: string;
  tiltDeg?: number | string;
  iconId?: StampIconId | string;
}

export interface PassportStampSvgProps {
  stamp?: PassportStampLike | AnyStamp | null;
  size?: number;
  showTilt?: boolean;
}

/**
 * Pure vector vintage hand-inked digital passport stamp.
 * Supports 4 shapes (circle, oval, rect, shield), 6 ink colors, 32 icons, and tilt angle.
 */
export default function PassportStampSvg({
  stamp = {},
  size = 108,
  showTilt = true,
}: PassportStampSvgProps) {
  const uid = useId().replace(/:/g, '');
  const safeStamp: PassportStampLike = stamp || {};
  const shape = safeStamp.shape || 'circle';
  const color = safeStamp.inkColor || '#1d4ed8';
  const country = String(safeStamp.country || 'JP').toUpperCase().slice(0, 2);
  const rawDate = String(safeStamp.date || '').slice(0, 10);
  const dateCompact = rawDate ? rawDate.replace(/-/g, '.') : '----.--.--';
  const year = rawDate ? rawDate.slice(0, 4) : '';
  const tilt = showTilt && Number.isFinite(Number(safeStamp.tiltDeg)) ? Number(safeStamp.tiltDeg) : 0;
  const isOval = shape === 'oval';
  const isRect = shape === 'rect';
  const isShield = shape === 'shield';
  const isCircle = !isOval && !isRect && !isShield;

  const w = isOval || isRect ? Math.round(size * 1.18) : size;
  const h = isOval ? Math.round(size * 0.86) : isRect ? Math.round(size * 0.82) : size;

  const renderFrame = () => {
    if (isOval) {
      return (
        <>
          <ellipse cx="64" cy="46" rx="60" ry="42" fill="none" stroke={color} strokeWidth="2.8" />
          <ellipse cx="64" cy="46" rx="54" ry="36" fill="none" stroke={color} strokeWidth="1.2" strokeDasharray="4 2.5" />
        </>
      );
    }
    if (isRect) {
      return (
        <>
          <rect x="4" y="4" width="120" height="80" rx="9" fill="none" stroke={color} strokeWidth="2.8" />
          <rect x="9.5" y="9.5" width="109" height="69" rx="6" fill="none" stroke={color} strokeWidth="1.2" strokeDasharray="5 2.5" />
          <line x1="16" y1="26" x2="112" y2="26" stroke={color} strokeWidth="0.9" strokeOpacity="0.6" />
          <line x1="16" y1="62" x2="112" y2="62" stroke={color} strokeWidth="0.9" strokeOpacity="0.6" />
        </>
      );
    }
    if (isShield) {
      return (
        <>
          <path
            d="M54 4 L98 16 V54 C98 78 78 96 54 104 C30 96 10 78 10 54 V16 Z"
            fill="none"
            stroke={color}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M54 10 L92 20.5 V53 C92 73 74.5 89 54 97 C33.5 89 16 73 16 53 V20.5 Z"
            fill="none"
            stroke={color}
            strokeWidth="1.2"
            strokeDasharray="4 2.5"
            strokeLinejoin="round"
          />
        </>
      );
    }
    return (
      <>
        <circle cx="54" cy="54" r="50" fill="none" stroke={color} strokeWidth="2.8" />
        <circle cx="54" cy="54" r="44" fill="none" stroke={color} strokeWidth="1.2" strokeDasharray="4 2.5" />
      </>
    );
  };

  const vbW = isOval || isRect ? 128 : 108;
  const vbH = isOval ? 92 : isRect ? 88 : 108;
  const cx = vbW / 2;
  const topY = isRect ? 20 : isOval ? 25 : 29;
  const bottomY = isRect ? 74 : isOval ? 74 : 79;
  const topFontSize = isRect ? 9.2 : isOval ? 8.0 : 8.2;
  const topLetterSpacing = isRect ? 1.4 : isOval ? 0.9 : 0.8;
  const bottomFontSize = isRect ? 8.6 : isOval ? 7.8 : 7.8;
  const iconSize = Math.round(size * 0.25);
  const topLabel = `★ ${country}${year ? ` · ${year}` : ''} ★`;
  const topArcId = `stamp-arc-top-${uid}`;
  const bottomArcId = `stamp-arc-bot-${uid}`;
  const iconId = typeof safeStamp.iconId === 'string' ? safeStamp.iconId : undefined;

  return (
    <div
      className="passport-stamp-svg-wrap"
      style={{
        width: w,
        height: h,
        transform: `rotate(${tilt}deg)`,
        color,
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${vbW} ${vbH}`}
        style={{ position: 'absolute', inset: 0, opacity: 0.92 }}
        aria-hidden="true"
      >
        {isCircle && (
          <defs>
            <path id={topArcId} d="M 20,54 A 34,34 0 1,1 88,54" />
            <path id={bottomArcId} d="M 18,54 A 36,36 0 0,0 90,54" />
          </defs>
        )}
        {renderFrame()}
        {isCircle ? (
          <>
            <text
              fill={color}
              fontSize="8.3"
              fontWeight="800"
              letterSpacing="1.2"
              fontFamily="'JetBrains Mono', monospace"
            >
              <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
                {topLabel}
              </textPath>
            </text>
            <text
              fill={color}
              fontSize="8.0"
              fontWeight="800"
              letterSpacing="0.9"
              fontFamily="'JetBrains Mono', monospace"
            >
              <textPath href={`#${bottomArcId}`} startOffset="50%" textAnchor="middle">
                {dateCompact}
              </textPath>
            </text>
          </>
        ) : (
          <>
            <text
              x={cx}
              y={topY}
              textAnchor="middle"
              fill={color}
              fontSize={topFontSize}
              fontWeight="800"
              letterSpacing={topLetterSpacing}
              fontFamily="'JetBrains Mono', monospace"
            >
              {topLabel}
            </text>
            <text
              x={cx}
              y={bottomY}
              textAnchor="middle"
              fill={color}
              fontSize={bottomFontSize}
              fontWeight="800"
              letterSpacing="0.6"
              fontFamily="'JetBrains Mono', monospace"
            >
              {dateCompact}
            </text>
          </>
        )}
      </svg>

      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0.92,
          marginTop: isShield ? -3 : 0,
        }}
      >
        <StampGlyph iconId={iconId} size={iconSize} color={color} />
      </div>
    </div>
  );
}
