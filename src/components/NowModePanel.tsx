import { useEffect, useMemo, useState } from 'react';
import {
  CloudRain,
  Coins,
  Compass,
  ExternalLink,
  Lock,
  MapPin,
  Navigation,
  Phone,
  Plane,
  Radio,
  ShieldAlert,
  Sparkles,
  Umbrella,
} from 'lucide-react';
import {
  getEmergencyInfoForCountry,
  iso2ToFlag,
  loadEmergencyDataset,
  sanitizeTelHref,
  type EmergencyDataset,
} from '../services/destinationGuideService';
import type { WeatherData } from '../services/weatherApi';
import type { LangCode, Stop, Trip } from '../types/travel';
import { convertCurrency, formatMoney, type FxRatesMap } from '../utils/currency';
import { pickLocalized, t } from '../utils/i18n';
import {
  dayHasPlanBStops,
  formatMinutesToTime,
  resolveStopForPlanB,
} from '../utils/itineraryDiagnostics';
import { buildWalkingNavLinks, computeNowModeState } from '../utils/nowModeEngine';

export interface NowModePanelProps {
  lang: LangCode;
  trip: Trip | null | undefined;
  weather: WeatherData | null;
  effectiveRates: FxRatesMap;
  baseCurrency: string;
  planBDayIds: Record<string, boolean>;
  onTogglePlanBDay: (dayId: string) => void;
  onLocateStop: (dayIndex: number, stop: Stop) => void;
  onOpenVault: () => void;
  onOpenEmergencyGuide: () => void;
  onOpenAviation: () => void;
}

export default function NowModePanel({
  lang,
  trip,
  weather,
  effectiveRates,
  baseCurrency,
  planBDayIds,
  onTogglePlanBDay,
  onLocateStop,
  onOpenVault,
  onOpenEmergencyGuide,
  onOpenAviation,
}: NowModePanelProps) {
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [simDayIndex, setSimDayIndex] = useState<number | null>(null);
  const [simClockMin, setSimClockMin] = useState<number | null>(null);
  const [fxAmount, setFxAmount] = useState<string>('1000');
  const [emergencyDs, setEmergencyDs] = useState<EmergencyDataset | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setSimDayIndex(null);
    setSimClockMin(null);
  }, [trip?.id]);

  useEffect(() => {
    let alive = true;
    void loadEmergencyDataset()
      .then((ds) => {
        if (alive) setEmergencyDs(ds);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const nowState = useMemo(
    () =>
      computeNowModeState(trip, {
        now: nowTick,
        simulatedDayIndex: simDayIndex,
        simulatedMinutes: simClockMin,
      }),
    [trip, nowTick, simDayIndex, simClockMin],
  );

  const activeDay = nowState.daySummaries[nowState.activeDayIndex]?.day;
  const activeDayDate = nowState.daySummaries[nowState.activeDayIndex]?.dateStr || '';
  const isPlanBOn = Boolean(activeDay && planBDayIds[activeDay.id]);
  const hasPlanB = dayHasPlanBStops(activeDay);

  const currentStopResolved = nowState.currentStop
    ? resolveStopForPlanB(nowState.currentStop, isPlanBOn)
    : null;
  const nextStopResolved = nowState.nextStop
    ? resolveStopForPlanB(nowState.nextStop, isPlanBOn)
    : null;

  const focusStop = currentStopResolved || nextStopResolved || (activeDay?.stops?.[0] ? resolveStopForPlanB(activeDay.stops[0], isPlanBOn) : null);
  const focusNavLinks = buildWalkingNavLinks(focusStop);

  const countryCode = String(trip?.country || 'JP').toUpperCase();
  const localCurrency = String(trip?.defaultCurrency || 'JPY').toUpperCase();
  const targetCurrency = localCurrency === baseCurrency ? (baseCurrency === 'HKD' ? 'USD' : 'HKD') : baseCurrency;
  const fxNum = Math.max(0, Number(fxAmount) || 0);
  const fxConverted = convertCurrency(fxNum, localCurrency, targetCurrency, effectiveRates);

  const emergencyInfo = useMemo(
    () => getEmergencyInfoForCountry(countryCode, emergencyDs),
    [countryCode, emergencyDs],
  );

  const isRainLikely = Boolean(weather && Number(weather.rainProb) >= 40);

  return (
    <div id="now-mode-panel" className="pane-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Live Status / Countdown Hero */}
      <div
        className="panel-card"
        style={{
          background:
            nowState.phase === 'in_trip' && !nowState.isSimulating
              ? 'var(--live-green-bg)'
              : 'var(--info-bg)',
          borderColor:
            nowState.phase === 'in_trip' && !nowState.isSimulating
              ? 'var(--live-green-border)'
              : 'var(--info-border)',
          display: 'flex',
          flexDirection: 'column',
          gap: 9,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Radio
              size={16}
              style={{
                color:
                  nowState.phase === 'in_trip' && !nowState.isSimulating
                    ? 'var(--live-green)'
                    : 'var(--accent-text)',
              }}
            />
            <strong style={{ fontSize: 14.5, color: 'var(--text-primary)' }}>
              {t(lang, 'now.title')}
            </strong>
          </div>

          <span className={`tag ${nowState.phase === 'in_trip' && !nowState.isSimulating ? 'tag-green' : 'tag-blue'} num`}>
            {nowState.phase === 'in_trip' && !nowState.isSimulating
              ? t(lang, 'now.inTripBadge', { day: nowState.activeDayIndex + 1 })
              : nowState.phase === 'pre_trip'
                ? t(lang, 'now.countdownBadge', { days: nowState.daysUntilStart })
                : t(lang, 'now.previewBadge', { day: nowState.activeDayIndex + 1 })}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12, color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
          <span>
            {activeDay?.title || `Day ${nowState.activeDayIndex + 1}`}
            {activeDayDate ? ` · ${activeDayDate}` : ''}
          </span>
          <span className="num" style={{ fontWeight: 700 }}>
            {formatMinutesToTime(nowState.nowMinutes)} · {nowState.completedCount}/{nowState.totalStops} ({nowState.progressPct}%)
          </span>
        </div>

        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${nowState.progressPct}%`, background: 'var(--live-green)' }}
          />
        </div>

        {/* Simulation day/time controls when pre-trip or user wants to preview another day */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <select
            id="now-day-select"
            className="select"
            style={{ width: 'auto', minWidth: 128, padding: '4px 8px', fontSize: 11.5 }}
            value={nowState.activeDayIndex}
            onChange={(e) => setSimDayIndex(Number(e.target.value))}
            aria-label="Preview day"
          >
            {nowState.daySummaries.map((ds) => (
              <option key={ds.day.id} value={ds.dayIndex}>
                Day {ds.dayIndex + 1}{ds.dateStr ? ` (${ds.dateStr.slice(5)})` : ''}
              </option>
            ))}
          </select>

          <input
            id="now-clock-input"
            type="time"
            className="input num"
            style={{ width: 106, padding: '4px 7px', fontSize: 11.5 }}
            value={formatMinutesToTime(nowState.nowMinutes)}
            onChange={(e) => {
              const parts = e.target.value.split(':');
              if (parts.length === 2) {
                setSimClockMin(Number(parts[0]) * 60 + Number(parts[1]));
              }
            }}
            aria-label={t(lang, 'now.simClock')}
          />

          {hasPlanB && activeDay && (
            <button
              type="button"
              id="now-planb-toggle-btn"
              className={`btn btn-xs ${isPlanBOn ? 'btn-primary' : ''}`}
              onClick={() => onTogglePlanBDay(activeDay.id)}
            >
              <Umbrella size={12} />
              <span>{isPlanBOn ? t(lang, 'planB.activeLabel') : t(lang, 'planB.switchBtn')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Weather & Rain Alert */}
      {weather && (
        <div
          className="panel-card"
          style={{
            background: isRainLikely ? 'var(--warn-amber-bg)' : 'var(--bg-surface)',
            borderColor: isRainLikely ? 'var(--warn-amber-border)' : 'var(--border-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CloudRain size={17} style={{ color: isRainLikely ? 'var(--warn-amber)' : 'var(--accent-text)' }} />
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                {weather.cityId && weather.cityId !== 'custom'
                  ? weather.cityId
                  : trip?.region || countryCode}{' '}
                · <span className="num">{weather.minTemp}°–{weather.maxTemp}°C</span> · ☔{' '}
                <span className="num">{weather.rainProb}%</span>
              </div>
              <div style={{ fontSize: 11, color: isRainLikely ? 'var(--warn-amber-text)' : 'var(--text-muted)' }}>
                {isRainLikely ? t(lang, 'now.rainAlertTip') : t(lang, 'now.weatherGoodTip')}
              </div>
            </div>
          </div>
          {isRainLikely && hasPlanB && activeDay && !isPlanBOn && (
            <button
              type="button"
              className="btn btn-xs btn-primary"
              onClick={() => onTogglePlanBDay(activeDay.id)}
            >
              <Umbrella size={12} />
              <span>{t(lang, 'planB.activateRainBtn')}</span>
            </button>
          )}
        </div>
      )}

      {/* Current & Next Stop Action Cards */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {currentStopResolved && (
          <div
            style={{
              padding: 11,
              borderRadius: 10,
              background: 'var(--live-green-bg)',
              border: '1px solid var(--live-green-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span className="tag tag-green">{t(lang, 'now.currentStop')}</span>
              {nowState.minutesRemainingAtCurrent !== null && (
                <span className="num" style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--live-green-text)' }}>
                  {t(lang, 'now.remainingMin', { min: nowState.minutesRemainingAtCurrent })}
                </span>
              )}
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>
              {pickLocalized(currentStopResolved.name, lang)}
              {Boolean(currentStopResolved.planBActive) && (
                <span className="tag tag-purple" style={{ marginLeft: 6 }}>Plan B</span>
              )}
            </div>
            {currentStopResolved.bookingCode && (
              <div className="tag tag-green num" style={{ alignSelf: 'flex-start' }}>
                {currentStopResolved.bookingCode}
              </div>
            )}
          </div>
        )}

        {nextStopResolved ? (
          <div
            id="now-next-stop-card"
            style={{
              padding: 11,
              borderRadius: 10,
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-light)',
              display: 'flex',
              flexDirection: 'column',
              gap: 7,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span className="tag tag-blue">{t(lang, 'now.nextStop')}</span>
              <span className="num" style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-text)' }}>
                {nextStopResolved.time || ''}{' '}
                {nowState.minutesToNextStop !== null
                  ? `(${t(lang, 'now.inMinutes', { min: nowState.minutesToNextStop })})`
                  : ''}
              </span>
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>
              {pickLocalized(nextStopResolved.name, lang)}
              {Boolean(nextStopResolved.planBActive) && (
                <span className="tag tag-purple" style={{ marginLeft: 6 }}>Plan B</span>
              )}
            </div>
            {nextStopResolved.notes && (
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>
                {nextStopResolved.notes.slice(0, 140)}
              </div>
            )}
          </div>
        ) : (
          <div style={{ padding: 12, borderRadius: 9, background: 'var(--bg-subtle)', fontSize: 12.5, color: 'var(--text-muted)' }}>
            <Sparkles size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {t(lang, 'now.dayComplete')}
          </div>
        )}

        {/* 1-Tap Walking Navigation + Locate on Map */}
        {focusStop && focusNavLinks && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <a
              id="now-gmaps-walk-link"
              href={focusNavLinks.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm btn-primary"
            >
              <Navigation size={13} />
              <span>{t(lang, 'now.walkGoogleMaps')}</span>
              <ExternalLink size={11} />
            </a>
            <a
              id="now-applemaps-walk-link"
              href={focusNavLinks.appleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm"
            >
              <Compass size={13} />
              <span>{t(lang, 'now.walkAppleMaps')}</span>
            </a>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onLocateStop(nowState.activeDayIndex, focusStop)}
            >
              <MapPin size={13} />
              <span>{t(lang, 'itinerary.locateMap')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Quick Vault, Today's Flights & Mini FX */}
      <div className="grid-2">
        <button
          type="button"
          id="now-open-vault-btn"
          className="btn"
          style={{ padding: '11px 12px', justifyContent: 'flex-start' }}
          onClick={onOpenVault}
        >
          <Lock size={15} style={{ color: 'var(--live-green)' }} />
          <span>{t(lang, 'vault.openBtn')}</span>
        </button>

        <button
          type="button"
          className="btn"
          style={{ padding: '11px 12px', justifyContent: 'flex-start' }}
          onClick={onOpenAviation}
        >
          <Plane size={15} style={{ color: 'var(--accent-text)' }} />
          <span>
            {nowState.todayFlights.length > 0
              ? `${nowState.todayFlights[0].flightNo || 'Flight'} (${nowState.todayFlights.length})`
              : t(lang, 'nav.aviation')}
          </span>
        </button>
      </div>

      {/* Mini Live FX Quick Converter */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800 }}>
          <Coins size={14} style={{ color: 'var(--accent-text)' }} />
          <span>{t(lang, 'now.miniFxTitle')}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            id="now-mini-fx-input"
            type="number"
            inputMode="decimal"
            className="input num"
            style={{ width: 120 }}
            value={fxAmount}
            onChange={(e) => setFxAmount(e.target.value)}
            aria-label={localCurrency}
          />
          <span className="tag tag-blue num">{localCurrency}</span>
          <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>≈</span>
          <strong id="now-mini-fx-output" className="num" style={{ fontSize: 15, color: 'var(--accent-text)' }}>
            {formatMoney(fxConverted, targetCurrency)}
          </strong>
        </div>
      </div>

      {/* 1-Tap Local Emergency SOS Strip */}
      <div
        className="panel-card"
        style={{
          background: 'var(--danger-red-bg)',
          borderColor: 'var(--danger-red-border)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--danger-red-text)', fontWeight: 800, fontSize: 12.5 }}>
            <ShieldAlert size={15} />
            <span>
              {iso2ToFlag(countryCode)} {t(lang, 'now.sosStripTitle')}
            </span>
          </div>
          <button type="button" className="btn btn-xs" onClick={onOpenEmergencyGuide}>
            {t(lang, 'now.fullSosGuide')}
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {(() => {
            const policeNum = emergencyInfo.police[0] || emergencyInfo.dispatch[0] || '';
            const ambulanceNum = emergencyInfo.ambulance[0] || emergencyInfo.dispatch[0] || '';
            const fireNum = emergencyInfo.fire[0] || '';
            return (
              <>
                {policeNum && (
                  <a
                    href={sanitizeTelHref(policeNum)}
                    className="btn btn-xs"
                    style={{ background: '#dc2626', borderColor: '#dc2626', color: '#ffffff' }}
                  >
                    <Phone size={11} />
                    <span>{t(lang, 'guide.policeLabel')} {policeNum}</span>
                  </a>
                )}
                {ambulanceNum && (
                  <a
                    href={sanitizeTelHref(ambulanceNum)}
                    className="btn btn-xs"
                    style={{ background: '#0b5cab', borderColor: '#0b5cab', color: '#ffffff' }}
                  >
                    <Phone size={11} />
                    <span>{t(lang, 'guide.ambulanceLabel')} {ambulanceNum}</span>
                  </a>
                )}
                {fireNum && (
                  <a
                    href={sanitizeTelHref(fireNum)}
                    className="btn btn-xs"
                    style={{ background: '#ea580c', borderColor: '#ea580c', color: '#ffffff' }}
                  >
                    <Phone size={11} />
                    <span>{t(lang, 'guide.fireLabel')} {fireNum}</span>
                  </a>
                )}
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
