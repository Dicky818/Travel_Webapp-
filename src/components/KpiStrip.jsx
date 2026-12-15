import { formatMoney } from '../utils/currency';
import { computeTripDistanceKm } from '../utils/geo';
import { t } from '../utils/i18n';

export default function KpiStrip({
  lang,
  trip,
  expenseSummary,
  effectiveRates,
  weather,
  savedCount,
  visitedCount,
}) {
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
        <div className="kpi-chip">
          <span className="kpi-label">{t(lang, 'kpi.weather')}</span>
          <span className="kpi-value num">
            {weather.minTemp}°–{weather.maxTemp}°C · {weather.rainProb}%
          </span>
        </div>
      )}
    </div>
  );
}
