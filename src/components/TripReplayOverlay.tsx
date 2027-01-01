import { useEffect, useRef, useState } from 'react';
import {
  FastForward,
  Film,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  X,
} from 'lucide-react';
import { iso2ToFlag } from '../services/destinationGuideService';
import type { LangCode } from '../types/travel';
import { getMediaBlob } from '../utils/db';
import { pickLocalized, t } from '../utils/i18n';
import type { TripReplayWaypoint } from '../utils/passportEngine';
import PassportStampSvg from './PassportStampSvg';

export type ReplaySpeed = 1 | 2;

export interface ReplayFocusOptions {
  speed: ReplaySpeed;
}

export type CaptureableCanvasElement = HTMLCanvasElement & {
  captureStream?: (frameRequestRate?: number) => MediaStream;
};

export interface TripReplayOverlayProps {
  lang: LangCode;
  tripTitle?: string;
  waypoints?: TripReplayWaypoint[];
  mapCanvasEl?: CaptureableCanvasElement | null;
  onFocusWaypoint?: (waypoint: TripReplayWaypoint, options: ReplayFocusOptions) => void;
  onClose?: () => void;
  onNotify?: (message: string) => void;
}

export default function TripReplayOverlay({
  lang,
  tripTitle = '',
  waypoints = [],
  mapCanvasEl = null,
  onFocusWaypoint,
  onClose,
  onNotify,
}: TripReplayOverlayProps) {
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<ReplaySpeed>(1); // 1 | 2
  const [thumbSrc, setThumbSrc] = useState<string | null>(null);
  const [recording, setRecording] = useState<boolean>(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const total = waypoints.length;
  const current = waypoints[Math.min(stepIdx, Math.max(0, total - 1))] || null;

  // Focus MapLibre camera smoothly whenever stepIdx changes
  useEffect(() => {
    if (!current) return;
    onFocusWaypoint?.(current, { speed });
  }, [current?.id, stepIdx]);

  // Load optional local thumbnail for current stamp
  useEffect(() => {
    if (!current?.mediaId) {
      setThumbSrc(null);
      return undefined;
    }
    let active = true;
    getMediaBlob(current.mediaId)
      .then((rec) => {
        if (active) setThumbSrc(rec?.dataUrl || null);
      })
      .catch(() => {
        if (active) setThumbSrc(null);
      });
    return () => {
      active = false;
    };
  }, [current?.mediaId]);

  // Auto-advance timer while playing
  useEffect(() => {
    if (!playing || total <= 1) return undefined;
    const intervalMs = speed === 2 ? 1700 : 3000;
    const id = setTimeout(() => {
      setStepIdx((prev) => {
        if (prev >= total - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => clearTimeout(id);
  }, [playing, stepIdx, speed, total]);

  // Cleanup MediaRecorder on unmount
  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  if (!current) return null;

  const stopRecording = (): void => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    setRecording(false);
  };

  const handleToggleRecord = (): void => {
    if (recording) {
      stopRecording();
      return;
    }
    if (
      !mapCanvasEl ||
      typeof mapCanvasEl.captureStream !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      onNotify?.(t(lang, 'replay.recordUnsupportedToast'));
      return;
    }
    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      if (!mimeType) {
        onNotify?.(t(lang, 'replay.recordUnsupportedToast'));
        return;
      }
      const stream = mapCanvasEl.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `trip-replay-${Date.now()}.webm`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          onNotify?.(t(lang, 'replay.recordSavedToast'));
        }
        setRecording(false);
      };
      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      setStepIdx(0);
      setPlaying(true);
      onNotify?.(t(lang, 'replay.recordingStartToast'));
    } catch {
      setRecording(false);
      onNotify?.(t(lang, 'replay.recordUnsupportedToast'));
    }
  };

  const pct = total > 1 ? Math.round((stepIdx / (total - 1)) * 100) : 100;
  const currentName = pickLocalized(current.name, lang);
  const stampCountry =
    typeof current.stamp?.country === 'string' && current.stamp.country
      ? current.stamp.country
      : 'JP';

  return (
    <div id="trip-replay-overlay" className="trip-replay-overlay">
      {/* Vintage Stamp + Stop Story Card */}
      <div className="trip-replay-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flexShrink: 0 }}>
            <PassportStampSvg stamp={current.stamp} size={76} showTilt />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
              <span className="tag tag-blue num" style={{ fontSize: 10 }}>
                Day {current.dayNumber}
              </span>
              <span className="num" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                {[current.date, current.time].filter(Boolean).join(' · ')}
              </span>
            </div>
            <div
              id="replay-current-stop-name"
              style={{
                fontWeight: 800,
                fontSize: 13.5,
                color: 'var(--text-primary)',
                marginTop: 3,
                lineHeight: 1.25,
              }}
            >
              {iso2ToFlag(stampCountry)} {currentName}
            </div>
            {current.highlights && (
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                  marginTop: 2,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {current.highlights}
              </div>
            )}
          </div>
          {thumbSrc && (
            <img
              src={thumbSrc}
              alt={currentName}
              style={{
                width: 58,
                height: 58,
                borderRadius: 8,
                objectFit: 'cover',
                border: '1px solid var(--border-med)',
                flexShrink: 0,
              }}
            />
          )}
        </div>

        {/* Progress Bar */}
        <div className="trip-replay-progress-track">
          <div className="trip-replay-progress-fill" style={{ width: `${pct}%` }} />
        </div>

        {/* Transport Controls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
          <div className="pill-row">
            <button
              type="button"
              id="replay-prev-btn"
              className="btn btn-xs"
              disabled={stepIdx === 0}
              onClick={() => {
                setPlaying(false);
                setStepIdx((i) => Math.max(0, i - 1));
              }}
            >
              <SkipBack size={12} />
            </button>
            <button
              type="button"
              id="replay-play-pause-btn"
              className="btn btn-xs btn-primary"
              onClick={() => {
                if (!playing && stepIdx >= total - 1) {
                  setStepIdx(0);
                  setPlaying(true);
                } else {
                  setPlaying((p) => !p);
                }
              }}
            >
              {playing ? <Pause size={12} /> : <Play size={12} />}
              <span>{playing ? t(lang, 'replay.pauseBtn') : t(lang, 'replay.playBtn')}</span>
            </button>
            <button
              type="button"
              id="replay-next-btn"
              className="btn btn-xs"
              disabled={stepIdx >= total - 1}
              onClick={() => {
                setPlaying(false);
                setStepIdx((i) => Math.min(total - 1, i + 1));
              }}
            >
              <SkipForward size={12} />
            </button>
            <button
              type="button"
              id="replay-speed-btn"
              className="btn btn-xs num"
              onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
            >
              <FastForward size={11} />
              <span>{speed}x</span>
            </button>
          </div>

          <div className="pill-row">
            <span id="replay-step-counter" className="tag num" style={{ fontSize: 10.5 }}>
              {stepIdx + 1} / {total}
            </span>
            <button
              type="button"
              id="replay-record-btn"
              className={`btn btn-xs ${recording ? 'btn-danger' : ''}`}
              title={t(lang, 'replay.recordBtn')}
              onClick={handleToggleRecord}
            >
              {recording ? <Square size={11} /> : <Film size={11} />}
              <span>{recording ? t(lang, 'replay.stopRecordBtn') : 'WebM'}</span>
            </button>
            <button
              type="button"
              id="replay-close-btn"
              className="btn btn-xs"
              title={tripTitle}
              aria-label={t(lang, 'common.close')}
              onClick={() => {
                if (recording) stopRecording();
                onClose?.();
              }}
            >
              <X size={12} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
