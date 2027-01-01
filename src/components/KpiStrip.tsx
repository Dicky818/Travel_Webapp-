import { useState } from 'react';
import type { WeatherData } from '../services/weatherApi';
import type { LangCode, Trip } from '../types/travel';
import { formatMoney } from '../utils/currency';
import { computeTripDistanceKm } from '../utils/geo';
import { t } from '../utils/i18n';

export interface KpiStripProps {
  lang: LangCode;
  trip: Trip | null | undefined;
  expenseSummary?: { totalHkd?: number } | null;
  effectiveRates?: Record<string, number> | null;
  weather?: WeatherData | null;
  savedCount: number;
  visitedCount: number;
}

export default function KpiStrip({
  lang,
  trip,
  expenseSummary,
  effectiveRates,
  weather,
  savedCount,
  visitedCount,
}: KpiStripProps) {
  const [weatherInfoOpen, setWeatherInfoOpen] = useState(false);

  const days = trip?.days || [];
  const totalStops = days.reduce((acc, d) => acc + (d.stops?.length || 0), 0);
  const totalKm = computeTripDistanceKm(days);
  const budgetHkd = Number(trip?.budgetHkd) || 1;
  const spentHkd = expenseSummary?.totalHkd || 0;
  const budgetPct = Math.round((spentHkd / budgetHkd) * 100);
  const budgetBadgeClass = budgetPct >= 100 ? 'danger' : budgetPct >= 80 ? 'warn' : 'good';

  const packing = trip?.packing || [];
  const packedCount = packing.filter((p) => p.packed).length;
  const packPct = packing.length ? Math.round((packedCount / packing.length) * 100) : 0;

  const hkdPer100Jpy = 100 / (effectiveRates?.JPY || 19.65);

  const weatherStatus = weather?.cacheStatus || (weather?.live ? 'live' : 'offline');
  const weatherStatusLabel =
    weatherStatus === 'live'
      ? t(lang, 'kpi.weatherLive')
      : weatherStatus === 'cache'
        ? t(lang, 'kpi.weatherCache')
        : t(lang, 'kpi.weatherOffline');
  const weatherBadgeClass =
    weatherStatus === 'live' ? 'good' : weatherStatus === 'cache' ? 'warn' : 'danger';
  const weatherSource = weather?.source || 'Open-Meteo';
  const weatherSourceUrl = weather?.sourceUrl || 'https://open-meteo.com/';
  const weatherUpdatedText = weather?.fetchedAt
    ? new Date(weather.fetchedAt).toLocaleString(lang === 'en' ? 'en-US' : 'zh-HK', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

  return (
    <div className="kpi-strip" aria-label="Trip KPI telemetry">
      <div className="kpi-chip">
        <span className="kpi-label">{t(lang, 'kpi.daysStops')}</span>
        <span className="kpi-value num">
          {days.length}D · {totalStops}
        </span>
      </div>

      <div className="kpi-chip">
        <span className="kpi-label">{t(lang, 'kpi.distance')}</span>
        <span className="kpi-value num">{totalKm} km</span>
      </div>

      <div className="kpi-chip">
        <span className="kpi-label">{t(lang, 'kpi.spend')}</span>
        <span className="kpi-value num">
          {formatMoney(spentHkd, 'HKD')} / {formatMoney(budgetHkd, 'HKD')}
        </span>
        <span className={`kpi-badge num ${budgetBadgeClass}`}>{budgetPct}%</span>
      </div>

      <div className="kpi-chip">
        <span className="kpi-label">{t(lang, 'kpi.fxRate')}</span>
        <span className="kpi-value num">¥100 ≈ HK${hkdPer100Jpy.toFixed(2)}</span>
      </div>

      <div className="kpi-chip">
        <span className="kpi-label">{t(lang, 'kpi.packing')}</span>
        <span className="kpi-value num">
          {packedCount}/{packing.length}
        </span>
        <span className="kpi-badge good num">{packPct}%</span>
      </div>

      <div className="kpi-chip">
        <span className="kpi-label">{t(lang, 'kpi.gourmet')}</span>
        <span className="kpi-value num">
          {savedCount} / {visitedCount}
        </span>
      </div>

      {weather && (
        <div
          className="kpi-chip"
          style={{ position: 'relative', cursor: 'pointer' }}
          id="kpi-weather-chip"
          role="button"
          tabIndex={0}
          title={`${weatherSource} · ${weatherStatusLabel} · ${weather.cityId || trip?.region || ''} · ${weatherUpdatedText}`}
          onClick={() => setWeatherInfoOpen((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setWeatherInfoOpen((v) => !v);
            }
          }}
        >
          <span className="kpi-label">{t(lang, 'kpi.weather')}</span>
          <span className="kpi-value num">
            {weather.minTemp}°–{weather.maxTemp}°C · {weather.rainProb}%
          </span>
          <span className={`kpi-badge ${weatherBadgeClass}`} style={{ whiteSpace: 'nowrap' }}>
            {weatherSource} · {weatherStatusLabel}
          </span>
          {weatherInfoOpen && (
            <div
              id="kpi-weather-popover"
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                top: 90,
                right: 12,
                zIndex: 2500,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-med)',
                borderRadius: 10,
                boxShadow: 'var(--shadow-lg)',
                padding: '10px 12px',
                minWidth: 230,
                fontSize: 12,
                color: 'var(--text-primary)',
                lineHeight: 1.5,
                cursor: 'default',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 4,
                }}
              >
                <strong>{t(lang, 'kpi.weatherSourceTitle')}</strong>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => setWeatherInfoOpen(false)}
                >
                  ×
                </button>
              </div>
              <div>
                {t(lang, 'kpi.weatherCityLabel')}：
                <strong>{(weather.cityId || trip?.region || 'Tokyo').toUpperCase()}</strong>
              </div>
              <div>
                {t(lang, 'kpi.weatherStatusLabel')}：
                <span className={`kpi-badge ${weatherBadgeClass}`} style={{ marginLeft: 4 }}>
                  {weatherStatusLabel}
                </span>
              </div>
              <div className="num">
                {t(lang, 'kpi.weatherUpdatedLabel')}：{weatherUpdatedText}
              </div>
              <div style={{ marginTop: 6 }}>
                <a
                  href={weatherSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--accent-text)', fontWeight: 700, textDecoration: 'underline' }}
                >
                  {weatherSource} ↗
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
