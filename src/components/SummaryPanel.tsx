import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChartData, ChartOptions } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { BookOpen, Calendar, Camera, Copy, Download, FileText, Map, Printer, Share2, Stamp, Trash2, Upload } from 'lucide-react';
import type {
  FlightRecord,
  GourmetItem,
  LangCode,
  LocalizedText,
  PhotoFootprint,
  Trip,
} from '../types/travel';
import { formatMoney, type FxRatesMap } from '../utils/currency';
import { EXPENSE_CATEGORIES, computeSettlements, type ExpenseSummary } from '../utils/expenses';
import { computeTripDistanceKm } from '../utils/geo';
import { pickLocalized, t } from '../utils/i18n';
import FlightsHotelsCard from './FlightsHotelsCard';
import IcsExportModal from './IcsExportModal';
import ShareTripModal from './ShareTripModal';

export interface SummaryPanelProps {
  lang: LangCode;
  trip: Trip | null | undefined;
  expenseSummary?: ExpenseSummary | null;
  ratesFromHkd?: FxRatesMap;
  gourmetList?: GourmetItem[];
  savedGourmetIds: string[];
  visitedGourmetIds: string[];
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onOpenGeoImport?: () => void;
  onImportPhotoFootprints?: (footprints: PhotoFootprint[]) => void;
  onClearPhotoFootprints?: () => void;
  onOpenPassport?: () => void;
  onOpenPhotoDiscovery?: () => void;
  onUpdateTripFlights?: (nextFlights: FlightRecord[]) => void;
  onNotify?: (message: string) => void;
}

interface BookedStopSummary {
  day: number;
  name: string | LocalizedText;
  code: string;
  time?: string;
}

function isOfflineFontError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const rec = err as { code?: unknown; message?: unknown };
  return rec.code === 'OFFLINE_FONT' || rec.message === 'OFFLINE_FONT';
}

function readIsDarkTheme(): boolean {
  return (
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'dark'
  );
}

function resolveCssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const val = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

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
  onImportPhotoFootprints,
  onClearPhotoFootprints,
  onOpenPassport,
  onOpenPhotoDiscovery,
  onUpdateTripFlights,
  onNotify,
}: SummaryPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const photoFileRef = useRef<HTMLInputElement | null>(null);
  const [icsModalOpen, setIcsModalOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [photoBookBusy, setPhotoBookBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(readIsDarkTheme);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDarkTheme(root.getAttribute('data-theme') === 'dark');
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  const chartTheme = useMemo(
    () => ({
      textColor: resolveCssVar('--text-secondary', isDarkTheme ? '#cbd5e1' : '#334155'),
      surfaceColor: resolveCssVar('--bg-surface', isDarkTheme ? '#111827' : '#ffffff'),
      tooltipBg: resolveCssVar('--toast-bg', isDarkTheme ? '#1e293b' : '#0f172a'),
      tooltipText: resolveCssVar('--toast-text', '#f8fafc'),
      tooltipBorder: resolveCssVar('--border-med', isDarkTheme ? '#334155' : '#cbd5e1'),
    }),
    [isDarkTheme],
  );

  const doughnutOptions: ChartOptions<'doughnut'> = useMemo(
    () => ({
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: chartTheme.textColor },
        },
        tooltip: {
          backgroundColor: chartTheme.tooltipBg,
          titleColor: chartTheme.tooltipText,
          bodyColor: chartTheme.tooltipText,
          borderColor: chartTheme.tooltipBorder,
          borderWidth: 1,
        },
      },
    }),
    [chartTheme],
  );

  const days = trip?.days || [];
  const totalStops = days.reduce((acc, d) => acc + (d.stops?.length || 0), 0);
  const totalKm = computeTripDistanceKm(days);
  const packing = trip?.packing || [];
  const packedCount = packing.filter((p) => p.packed).length;
  const packPct = packing.length ? Math.round((packedCount / packing.length) * 100) : 0;

  const members = trip?.members?.length ? trip.members : ['Me'];
  const settlement = computeSettlements(trip?.expenses || [], members, ratesFromHkd);

  const bookedStops: BookedStopSummary[] = [];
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

  const chartData: ChartData<'doughnut'> = {
    labels: EXPENSE_CATEGORIES.map((c) => t(lang, `expenses.cat.${c.key}`)),
    datasets: [
      {
        data: EXPENSE_CATEGORIES.map((c) =>
          Number((expenseSummary?.byCategory?.[c.key] || 0).toFixed(2)),
        ),
        backgroundColor: EXPENSE_CATEGORIES.map((c) => c.color),
        borderColor: chartTheme.surfaceColor,
        borderWidth: 1,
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
          (d.stops || []).map((s, si) => `  ${si + 1}. ${s.time || '--:--'} ${pickLocalized(s.name, lang)}`).join('\n'),
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onNotify?.(t(lang, 'expenses.copied'));
    } catch {
      onNotify?.(lines[0]);
    }
  };

  const handleExportPdfBooklet = async () => {
    if (!trip || pdfBusy) return;
    setPdfBusy(true);
    try {
      const { exportTripBookletPdf } = await import('../utils/pdfExporter');
      await exportTripBookletPdf({
        trip,
        lang,
        expenseSummary,
        ratesFromHkd,
      });
      onNotify?.(t(lang, 'summary.pdfSuccess'));
    } catch (err) {
      if (isOfflineFontError(err)) {
        onNotify?.(t(lang, 'summary.pdfOfflineFont'));
      } else {
        onNotify?.(t(lang, 'summary.pdfFailed'));
      }
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExportPhotoBookPdf = async () => {
    if (!trip || photoBookBusy) return;
    setPhotoBookBusy(true);
    try {
      const { exportTripPhotoBookPdf } = await import('../utils/pdfExporter');
      await exportTripPhotoBookPdf({ trip, lang });
      onNotify?.(t(lang, 'photoBook.exportSuccess'));
    } catch (err) {
      if (isOfflineFontError(err)) {
        onNotify?.(t(lang, 'summary.pdfOfflineFont'));
      } else {
        onNotify?.(t(lang, 'summary.pdfFailed'));
      }
    } finally {
      setPhotoBookBusy(false);
    }
  };

  const handlePhotoFiles = async (fileList: FileList | null) => {
    const files = Array.from(fileList || []);
    if (!files.length || photoBusy) return;
    setPhotoBusy(true);
    try {
      const { extractPhotoFootprints } = await import('../utils/photoFootprints');
      const { footprints, skippedCount } = await extractPhotoFootprints(files, {
        tripId: trip?.id || '',
        tripStartDate: trip?.startDate || '',
        daysCount: days.length || 1,
      });
      if (footprints.length > 0) {
        const normalizedFootprints: PhotoFootprint[] = footprints.map((fp) => ({
          ...fp,
          takenAt: fp.takenAt ?? undefined,
          mediaId: fp.mediaId ?? undefined,
        }));
        onImportPhotoFootprints?.(normalizedFootprints);
        onNotify?.(
          t(lang, 'photos.importSuccess', { n: footprints.length, skipped: skippedCount }),
        );
      } else {
        onNotify?.(t(lang, 'photos.noGpsFound'));
      }
    } catch {
      onNotify?.(t(lang, 'photos.importError'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const photoCount = (trip?.photoFootprints || []).length;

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
          <button
            type="button"
            id="export-pdf-booklet-btn"
            className="btn btn-sm btn-primary"
            disabled={pdfBusy}
            onClick={handleExportPdfBooklet}
          >
            <FileText size={13} />
            <span>{pdfBusy ? t(lang, 'summary.pdfGenerating') : t(lang, 'summary.exportPdfBtn')}</span>
          </button>
          <button
            type="button"
            id="export-pdf-photobook-btn"
            className="btn btn-sm"
            style={{
              borderColor: 'var(--warn-amber-border)',
              color: 'var(--warn-amber-text)',
              background: 'var(--warn-amber-bg)',
              fontWeight: 700,
            }}
            disabled={photoBookBusy}
            onClick={handleExportPhotoBookPdf}
          >
            <BookOpen size={13} />
            <span>{photoBookBusy ? t(lang, 'summary.pdfGenerating') : t(lang, 'photoBook.btnLabel')}</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={() => window.print()}>
            <Printer size={13} />
            <span>{t(lang, 'summary.printPdf')}</span>
          </button>
          {onOpenPassport && (
            <button
              type="button"
              id="summary-open-passport-btn"
              className="btn btn-sm"
              style={{
                borderColor: 'var(--live-green)',
                color: 'var(--live-green-text)',
                fontWeight: 700,
              }}
              onClick={onOpenPassport}
            >
              <Stamp size={13} />
              <span>{t(lang, 'nav.passport')}</span>
            </button>
          )}
          {onOpenPhotoDiscovery && (
            <button
              type="button"
              id="summary-photo-discovery-btn"
              className="btn btn-sm"
              style={{
                borderColor: 'var(--purple-text)',
                color: 'var(--purple-text)',
                fontWeight: 700,
              }}
              onClick={onOpenPhotoDiscovery}
            >
              <Camera size={13} />
              <span>{t(lang, 'photoDiscovery.shortBtn')}</span>
            </button>
          )}
          <button
            type="button"
            id="open-share-trip-btn"
            className="btn btn-sm"
            style={{
              borderColor: 'var(--accent-text)',
              color: 'var(--accent-text)',
              fontWeight: 700,
            }}
            onClick={() => setShareOpen(true)}
          >
            <Share2 size={13} />
            <span>{t(lang, 'share.btnLabel')}</span>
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
          <button
            type="button"
            id="import-photo-footprints-btn"
            className="btn btn-sm"
            disabled={photoBusy}
            onClick={() => photoFileRef.current?.click()}
          >
            <Camera size={13} />
            <span>
              {photoBusy ? t(lang, 'photos.scanning') : t(lang, 'photos.btnLabel')}
              {photoCount > 0 ? ` (${photoCount})` : ''}
            </span>
          </button>
          {photoCount > 0 && (
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => onClearPhotoFootprints?.()}
            >
              <Trash2 size={12} />
              <span>{t(lang, 'photos.clearBtn')}</span>
            </button>
          )}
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
          <input
            ref={photoFileRef}
            type="file"
            accept="image/jpeg,image/jpg,image/heic,image/heif,image/webp,image/*"
            multiple
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.length) handlePhotoFiles(e.target.files);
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
      <FlightsHotelsCard
        lang={lang}
        trip={trip}
        onUpdateTripFlights={onUpdateTripFlights}
        onNotify={onNotify}
      />

      {/* Chart + Settlement */}
      <div className="grid-2">
        <div className="panel-card">
          <strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
            {t(lang, 'expenses.chartCat')}
          </strong>
          <div className="chart-box" style={{ height: 190 }}>
            <Doughnut data={chartData} options={doughnutOptions} />
          </div>
        </div>

        <div className="panel-card">
          <strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
            {t(lang, 'summary.settlement')}
          </strong>
          {settlement.transfers.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--live-green-text)', fontWeight: 600 }}>
              {t(lang, 'expenses.settlementBalanced')}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {settlement.transfers.map((tr, i) => (
                <div key={i} style={{ fontSize: 12, padding: '6px 8px', background: 'var(--bg-subtle)', borderRadius: 6 }}>
                  <strong>{tr.from}</strong> → <strong style={{ color: 'var(--accent-text)' }}>{tr.to}</strong>:{' '}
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
                      D{b.day} · {pickLocalized(b.name, lang)}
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
            <div key={d.id} style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--accent-text)' }}>
                Day {idx + 1} · {d.title}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                {(d.stops || []).map((s) => `${s.time || '--:--'} ${pickLocalized(s.name, lang)}`).join(' → ') || '-'}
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

      <ShareTripModal
        lang={lang}
        isOpen={shareOpen}
        trip={trip}
        onClose={() => setShareOpen(false)}
        onNotify={onNotify}
      />
    </div>
  );
}
