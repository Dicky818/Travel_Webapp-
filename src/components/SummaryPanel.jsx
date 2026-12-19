import { useRef, useState } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { Calendar, Copy, Download, Map, Printer, Upload } from 'lucide-react';
import { formatMoney } from '../utils/currency';
import { EXPENSE_CATEGORIES, computeSettlements } from '../utils/expenses';
import { computeTripDistanceKm } from '../utils/geo';
import { pickLocalized, t } from '../utils/i18n';
import FlightsHotelsCard from './FlightsHotelsCard';
import IcsExportModal from './IcsExportModal';

export default function SummaryPanel({
  lang,
  trip,
  expenseSummary,
  ratesFromHkd,
  gourmetList,
  savedGourmetIds,
  visitedGourmetIds,
  onExportJson,
  onImportJsonFile,
  onOpenGeoImport,
  onNotify,
}) {
  const fileRef = useRef(null);
  const [icsModalOpen, setIcsModalOpen] = useState(false);
  const days = trip?.days || [];
  const totalStops = days.reduce((acc, d) => acc + (d.stops?.length || 0), 0);
  const totalKm = computeTripDistanceKm(days);
  const packing = trip?.packing || [];
  const packedCount = packing.filter((p) => p.packed).length;
  const packPct = packing.length ? Math.round((packedCount / packing.length) * 100) : 0;

  const members = trip?.members?.length ? trip.members : ['Me'];
  const settlement = computeSettlements(trip?.expenses || [], members, ratesFromHkd);

  const bookedStops = [];
  days.forEach((d, idx) => {
    (d.stops || []).forEach((s) => {
      if (s.bookingCode) {
        bookedStops.push({ day: idx + 1, name: s.name, code: s.bookingCode, time: s.time });
      }
    });
  });

  const savedOrVisitedGourmet = (gourmetList || []).filter(
    (g) => savedGourmetIds.includes(g.id) || visitedGourmetIds.includes(g.id),
  );

  const chartData = {
    labels: EXPENSE_CATEGORIES.map((c) => t(lang, `expenses.cat.${c.key}`)),
    datasets: [
      {
        data: EXPENSE_CATEGORIES.map((c) =>
          Number((expenseSummary?.byCategory?.[c.key] || 0).toFixed(2)),
        ),
        backgroundColor: EXPENSE_CATEGORIES.map((c) => c.color),
      },
    ],
  };

  const handleCopyTextSummary = async () => {
    const lines = [
      `=== ${trip?.title} (${trip?.region} · ${trip?.startDate}) ===`,
      `${days.length} Days · ${totalStops} Stops · ${totalKm} km`,
      `Spend: ${formatMoney(expenseSummary?.totalHkd || 0, 'HKD')} / Budget: ${formatMoney(trip?.budgetHkd || 0, 'HKD')}`,
      `Packing: ${packedCount}/${packing.length} (${packPct}%)`,
      '',
      ...days.map(
        (d, idx) =>
          `Day ${idx + 1}: ${d.title || ''}\n` +
          (d.stops || []).map((s, si) => `  ${si + 1}. ${s.time || '--:--'} ${s.name}`).join('\n'),
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onNotify?.(t(lang, 'expenses.copied'));
    } catch {
      onNotify?.(lines[0]);
    }
  };

  return (
    <div className="pane-scroll">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">{t(lang, 'summary.title')}</h2>
            <p className="panel-subtitle">{t(lang, 'summary.subtitle')}</p>
          </div>
        </div>

        <div className="pill-row no-print">
          <button type="button" className="btn btn-sm btn-primary" onClick={() => window.print()}>
            <Printer size={13} />
            <span>{t(lang, 'summary.printPdf')}</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={onExportJson}>
            <Download size={13} />
            <span>{t(lang, 'summary.exportJson')}</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
            <Upload size={13} />
            <span>{t(lang, 'summary.importJson')}</span>
          </button>
          <button
            type="button"
            id="export-ics-btn"
            className="btn btn-sm"
            onClick={() => setIcsModalOpen(true)}
          >
            <Calendar size={13} />
            <span>{t(lang, 'icsExport.btnLabel')}</span>
          </button>
          <button
            type="button"
            id="open-geo-import-summary-btn"
            className="btn btn-sm"
            onClick={() => onOpenGeoImport?.()}
          >
            <Map size={13} />
            <span>{t(lang, 'geoImport.btnLabel')}</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={handleCopyTextSummary}>
            <Copy size={13} />
            <span>{t(lang, 'summary.copyText')}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportJsonFile(file);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Overview Metrics */}
      <div className="panel-card">
        <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 8 }}>
          {trip?.title} · {t(lang, 'summary.overview')}
        </strong>
        <div className="grid-4">
          <div className="stat-box">
            <div className="stat-label">{t(lang, 'kpi.daysStops')}</div>
            <div className="stat-val num">
              {days.length}D · {totalStops}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">{t(lang, 'kpi.distance')}</div>
            <div className="stat-val num">{totalKm} km</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">{t(lang, 'expenses.totalSpent')}</div>
            <div className="stat-val num">{formatMoney(expenseSummary?.totalHkd || 0, 'HKD')}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">{t(lang, 'kpi.packing')}</div>
            <div className="stat-val num">
              {packedCount}/{packing.length} ({packPct}%)
            </div>
          </div>
        </div>
      </div>

      {/* Flights & Accommodations */}
      <FlightsHotelsCard lang={lang} trip={trip} />

      {/* Chart + Settlement */}
      <div className="grid-2">
        <div className="panel-card">
          <strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
            {t(lang, 'expenses.chartCat')}
          </strong>
          <div className="chart-box" style={{ height: 190 }}>
            <Doughnut
              data={chartData}
              options={{ maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }}
            />
          </div>
        </div>

        <div className="panel-card">
          <strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
            {t(lang, 'summary.settlement')}
          </strong>
          {settlement.transfers.length === 0 ? (
            <div style={{ fontSize: 12, color: '#0d9468', fontWeight: 600 }}>
              {t(lang, 'expenses.settlementBalanced')}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {settlement.transfers.map((tr, i) => (
                <div key={i} style={{ fontSize: 12, padding: '6px 8px', background: '#f8fafc', borderRadius: 6 }}>
                  <strong>{tr.from}</strong> → <strong style={{ color: '#0b5cab' }}>{tr.to}</strong>:{' '}
                  <span className="num">{formatMoney(tr.amountHkd, 'HKD')}</span>
                </div>
              ))}
            </div>
          )}

          {bookedStops.length > 0 && (
            <>
              <strong style={{ fontSize: 13, display: 'block', margin: '12px 0 6px' }}>
                {t(lang, 'summary.bookings')}
              </strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {bookedStops.map((b, idx) => (
                  <div key={idx} style={{ fontSize: 11.5, display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <span>
                      D{b.day} · {b.name}
                    </span>
                    <span className="tag tag-green num">{b.code}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Condensed Schedule */}
      <div className="panel-card">
        <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 8 }}>
          {t(lang, 'summary.schedule')}
        </strong>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {days.map((d, idx) => (
            <div key={d.id} style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0b5cab' }}>
                Day {idx + 1} · {d.title}
              </div>
              <div style={{ fontSize: 12, color: '#334155', marginTop: 3 }}>
                {(d.stops || []).map((s) => `${s.time || '--:--'} ${s.name}`).join(' → ') || '-'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Saved / Visited Gourmet */}
      {savedOrVisitedGourmet.length > 0 && (
        <div className="panel-card">
          <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 8 }}>
            {t(lang, 'summary.gourmetVisited')}
          </strong>
          <div className="pill-row">
            {savedOrVisitedGourmet.map((g) => (
              <span
                key={g.id}
                className={`tag ${visitedGourmetIds.includes(g.id) ? 'tag-green' : 'tag-amber'}`}
              >
                {pickLocalized(g.name, lang)} · ★{g.tabelogScore?.toFixed(2)}
              </span>
            ))}
          </div>
        </div>
      )}

      <IcsExportModal
        lang={lang}
        isOpen={icsModalOpen}
        trip={trip}
        onClose={() => setIcsModalOpen(false)}
        onNotify={onNotify}
      />
    </div>
  );
}
