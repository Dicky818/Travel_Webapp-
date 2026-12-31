import type { LangCode, LocalizableValue, Trip } from '../types/travel';
import { formatMoney } from './currency';
import { getMediaBlob } from './db';
import { EXPENSE_CATEGORIES, computeSettlements } from './expenses';
import { computeTripDistanceKm } from './geo';
import { pickLocalized, t } from './i18n';

const CJK_FONT_FAMILY = 'NotoSansTCBooklet';
const CJK_FONT_URL =
  'https://fonts.gstatic.com/s/notosanstc/v36/-nFuOG829Oofr2wohFbTp9ifNAn722rq0MXz76Cy_Co.ttf';

let fontRegistered = false;

type PdfFontStore = typeof import('@react-pdf/renderer').Font;

export interface PdfExportError extends Error {
  code?: string;
}

export interface ExpenseSummaryInput {
  totalHkd?: number;
  perPersonHkd?: number;
  byCategory?: Record<string, number>;
  byDay?: Record<number, number>;
}

export type PdfProgressStage = 'loading' | 'rendering';

export interface ExportTripBookletOptions {
  trip: Trip | null | undefined;
  lang?: LangCode | string;
  expenseSummary?: ExpenseSummaryInput | null;
  ratesFromHkd?: Record<string, number>;
  onProgress?: (stage: PdfProgressStage) => void;
}

export interface ExportTripBookletResult {
  filename: string;
  sizeBytes: number;
}

export interface ExportTripPhotoBookOptions {
  trip: Trip | null | undefined;
  lang?: LangCode | string;
  onProgress?: (stage: PdfProgressStage) => void;
}

export interface ExportTripPhotoBookResult {
  filename: string;
  sizeBytes: number;
  photoCount: number;
}

interface RawPhotoBookEntry {
  id: string;
  title: string;
  country: string;
  city: string;
  date: string;
  inkColor: string;
  note: string;
  gpsVerified: boolean;
  mediaIds: string[];
}

interface HydratedPhotoBookEntry extends RawPhotoBookEntry {
  photos: string[];
}

function asDisplayStr(val: unknown): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return '';
}

function displayLocalizable(val: LocalizableValue | unknown, lang: string): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object') return pickLocalized(val as LocalizableValue, lang);
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return '';
}

function buildSafeFilename(title: string = 'trip', suffix: string = 'booklet'): string {
  const clean = String(title || 'jp-travel-trip')
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${clean || 'jp-travel-trip'}-${suffix}.pdf`;
}

async function ensurePdfCjkFont(Font: PdfFontStore): Promise<void> {
  if (fontRegistered) return;
  try {
    const checkRes = await fetch(CJK_FONT_URL, { method: 'GET' });
    if (!checkRes.ok) {
      throw new Error('OFFLINE_FONT');
    }
    const fontBuf = await checkRes.arrayBuffer();
    const blobUrl = URL.createObjectURL(new Blob([fontBuf], { type: 'font/ttf' }));
    Font.register({
      family: CJK_FONT_FAMILY,
      src: blobUrl,
    });
    fontRegistered = true;
  } catch {
    const err: PdfExportError = new Error('OFFLINE_FONT');
    err.code = 'OFFLINE_FONT';
    throw err;
  }
}

export async function exportTripBookletPdf({
  trip,
  lang = 'zh-HK',
  expenseSummary,
  ratesFromHkd = {},
  onProgress,
}: ExportTripBookletOptions): Promise<ExportTripBookletResult> {
  if (!trip) throw new Error('NO_TRIP');
  onProgress?.('loading');

  const { Document, Page, Text, View, StyleSheet, Font, pdf } = await import('@react-pdf/renderer');

  await ensurePdfCjkFont(Font);

  onProgress?.('rendering');

  const styles = StyleSheet.create({
    page: {
      fontFamily: CJK_FONT_FAMILY,
      fontSize: 9.5,
      color: '#0f172a',
      paddingTop: 30,
      paddingBottom: 34,
      paddingHorizontal: 30,
      backgroundColor: '#ffffff',
    },
    coverPage: {
      fontFamily: CJK_FONT_FAMILY,
      padding: 40,
      backgroundColor: '#f8fafc',
      justifyContent: 'space-between',
    },
    coverBanner: {
      backgroundColor: '#0b5cab',
      borderRadius: 10,
      padding: 26,
      color: '#ffffff',
    },
    coverEyebrow: {
      fontSize: 10,
      letterSpacing: 1.5,
      color: '#bfdbfe',
      marginBottom: 8,
    },
    coverTitle: {
      fontSize: 22,
      color: '#ffffff',
      marginBottom: 8,
    },
    coverMeta: {
      fontSize: 11,
      color: '#e0f2fe',
      marginBottom: 4,
    },
    kpiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginTop: 18,
    },
    kpiCard: {
      width: '48%',
      backgroundColor: '#ffffff',
      borderWidth: 1,
      borderColor: '#cbd5e1',
      borderRadius: 8,
      padding: 12,
    },
    kpiLabel: {
      fontSize: 8.5,
      color: '#64748b',
      marginBottom: 4,
    },
    kpiValue: {
      fontSize: 14,
      color: '#0f172a',
    },
    sectionTitle: {
      fontSize: 13,
      color: '#0b5cab',
      borderBottomWidth: 1.5,
      borderBottomColor: '#0b5cab',
      paddingBottom: 4,
      marginBottom: 10,
      marginTop: 8,
    },
    card: {
      borderWidth: 1,
      borderColor: '#e2e8f0',
      borderRadius: 6,
      padding: 9,
      marginBottom: 7,
      backgroundColor: '#f8fafc',
    },
    rowBetween: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
    },
    dayHeader: {
      backgroundColor: '#eff6ff',
      borderLeftWidth: 3,
      borderLeftColor: '#0b5cab',
      paddingVertical: 5,
      paddingHorizontal: 8,
      marginTop: 10,
      marginBottom: 6,
    },
    dayTitle: {
      fontSize: 11,
      color: '#0b5cab',
    },
    stopRow: {
      flexDirection: 'row',
      borderBottomWidth: 0.7,
      borderBottomColor: '#e2e8f0',
      paddingVertical: 5,
      gap: 8,
    },
    stopTime: {
      width: 44,
      fontSize: 8.5,
      color: '#0b5cab',
    },
    stopOrder: {
      width: 24,
      fontSize: 8.5,
      color: '#64748b',
    },
    stopBody: {
      flex: 1,
    },
    stopName: {
      fontSize: 9.8,
      color: '#0f172a',
    },
    stopSub: {
      fontSize: 8,
      color: '#475569',
      marginTop: 2,
    },
    badge: {
      fontSize: 7.5,
      color: '#0f766e',
      backgroundColor: '#ccfbf1',
      paddingHorizontal: 5,
      paddingVertical: 2,
      borderRadius: 3,
    },
    footer: {
      position: 'absolute',
      bottom: 16,
      left: 30,
      right: 30,
      flexDirection: 'row',
      justifyContent: 'space-between',
      fontSize: 7.5,
      color: '#94a3b8',
    },
  });

  const days = trip.days || [];
  const totalStops = days.reduce((acc, d) => acc + (d.stops?.length || 0), 0);
  const totalKm = computeTripDistanceKm(days);
  const members = trip.members?.length ? trip.members : ['Me'];
  const flights = trip.flights || [];
  const hotels = trip.accommodations || [];
  const expenses = trip.expenses || [];
  const packing = trip.packing || [];
  const unpacked = packing.filter((p) => !p.packed);
  const packedCount = packing.length - unpacked.length;
  const spentHkd = expenseSummary?.totalHkd || 0;
  const spentJpy = Math.round(spentHkd * (ratesFromHkd?.JPY || 19.65));
  const settlement = computeSettlements(expenses, members, ratesFromHkd);

  const bookletDoc = (
    <Document title={trip.title || 'Global Travel Pro Booklet'} author="Global Travel Pro">
      {/* Cover Page */}
      <Page size="A4" style={styles.coverPage}>
        <View>
          <View style={styles.coverBanner}>
            <Text style={styles.coverEyebrow}>GLOBAL TRAVEL PRO · v2.3.0</Text>
            <Text style={styles.coverTitle}>{trip.title || 'Travel Booklet'}</Text>
            <Text style={styles.coverMeta}>
              {trip.region || ''} · {trip.startDate || ''}
            </Text>
            <Text style={styles.coverMeta}>
              {members.join(' / ')} ({members.length} pax)
            </Text>
          </View>

          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>{t(lang, 'kpi.daysStops')}</Text>
              <Text style={styles.kpiValue}>
                {days.length}D · {totalStops}
              </Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>{t(lang, 'kpi.distance')}</Text>
              <Text style={styles.kpiValue}>{totalKm} km</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>{t(lang, 'expenses.totalSpent')}</Text>
              <Text style={styles.kpiValue}>{formatMoney(spentHkd, 'HKD')}</Text>
              <Text style={{ fontSize: 8.5, color: '#64748b', marginTop: 2 }}>
                ≈ ¥{spentJpy.toLocaleString()} / {formatMoney(trip.budgetHkd || 0, 'HKD')}
              </Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>{t(lang, 'kpi.packing')}</Text>
              <Text style={styles.kpiValue}>
                {packedCount}/{packing.length}
              </Text>
            </View>
          </View>
        </View>

        <View>
          <Text style={{ fontSize: 8.5, color: '#64748b' }}>
            {t(lang, 'summary.subtitle')}
          </Text>
        </View>
      </Page>

      {/* Flights & Accommodations */}
      {(flights.length > 0 || hotels.length > 0) && (
        <Page size="A4" style={styles.page}>
          {flights.length > 0 && (
            <View>
              <Text style={styles.sectionTitle}>{t(lang, 'summary.pdfFlights')}</Text>
              {flights.map((fl, i) => {
                const flBookingCode = asDisplayStr(fl.bookingCode);
                const departTime = asDisplayStr(fl.departTime);
                const arriveTime = asDisplayStr(fl.arriveTime);
                return (
                  <View key={fl.id || i} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={{ fontSize: 10, color: '#0f172a' }}>
                        {fl.flightNo || ''} · {asDisplayStr(fl.from)} → {asDisplayStr(fl.to)}
                      </Text>
                      {flBookingCode ? <Text style={styles.badge}>{flBookingCode}</Text> : null}
                    </View>
                    <Text style={styles.stopSub}>
                      {[fl.date, departTime, arriveTime ? `→ ${arriveTime}` : '', fl.airline]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {hotels.length > 0 && (
            <View style={{ marginTop: 8 }}>
              <Text style={styles.sectionTitle}>{t(lang, 'summary.pdfHotels')}</Text>
              {hotels.map((h, i) => {
                const hotelBookingCode = asDisplayStr(h.bookingCode);
                return (
                  <View key={h.id || i} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={{ fontSize: 10, color: '#0f172a' }}>{h.name || ''}</Text>
                      {hotelBookingCode ? <Text style={styles.badge}>{hotelBookingCode}</Text> : null}
                    </View>
                    <Text style={styles.stopSub}>
                      {[h.checkIn ? `${h.checkIn} ~ ${h.checkOut || ''}` : '', h.address]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          <View style={styles.footer} fixed>
            <Text>{trip.title || 'Global Travel Pro'}</Text>
            <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
          </View>
        </Page>
      )}

      {/* Day-by-Day Itinerary */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.sectionTitle}>{t(lang, 'summary.schedule')}</Text>
        {days.map((d, dIdx) => (
          <View key={d.id || dIdx} wrap={false}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayTitle}>
                Day {dIdx + 1} · {d.title || ''}
              </Text>
            </View>
            {(d.stops || []).length === 0 ? (
              <Text style={{ fontSize: 8.5, color: '#94a3b8', marginLeft: 8, marginBottom: 4 }}>
                -
              </Text>
            ) : (
              (d.stops || []).map((s, sIdx) => {
                const stopAddress = asDisplayStr(s.address);
                return (
                  <View key={s.id || sIdx} style={styles.stopRow}>
                    <Text style={styles.stopOrder}>#{sIdx + 1}</Text>
                    <Text style={styles.stopTime}>{s.time || '--:--'}</Text>
                    <View style={styles.stopBody}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.stopName}>{displayLocalizable(s.name, lang)}</Text>
                        {s.bookingCode ? <Text style={styles.badge}>{s.bookingCode}</Text> : null}
                      </View>
                      {stopAddress || s.notes ? (
                        <Text style={styles.stopSub}>
                          {[stopAddress, s.notes].filter(Boolean).join(' · ')}
                        </Text>
                      ) : null}
                      {Number(s.estCostJpy) > 0 ? (
                        <Text style={styles.stopSub}>
                          Est. ¥{Number(s.estCostJpy).toLocaleString()}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        ))}

        <View style={styles.footer} fixed>
          <Text>{trip.title || 'Global Travel Pro'}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>

      {/* Settlement & Packing Summary */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.sectionTitle}>{t(lang, 'summary.settlement')}</Text>
        <View style={styles.card}>
          {settlement.balances.map((b) => (
            <View key={b.member} style={[styles.rowBetween, { marginBottom: 3 }]}>
              <Text style={{ fontSize: 9 }}>{b.member}</Text>
              <Text style={{ fontSize: 8.5, color: b.netHkd >= 0 ? '#0d9468' : '#b91c1c' }}>
                {b.netHkd >= 0 ? '+' : ''}
                {formatMoney(b.netHkd, 'HKD')}
              </Text>
            </View>
          ))}
        </View>

        <View style={{ marginBottom: 10 }}>
          {settlement.transfers.length === 0 ? (
            <Text style={{ fontSize: 9, color: '#0d9468' }}>
              {t(lang, 'expenses.settlementBalanced')}
            </Text>
          ) : (
            settlement.transfers.map((tr, idx) => (
              <View key={idx} style={styles.card}>
                <Text style={{ fontSize: 9 }}>
                  {tr.from} → {tr.to} : {formatMoney(tr.amountHkd, 'HKD')} (≈ ¥
                  {tr.amountJpy.toLocaleString()})
                </Text>
              </View>
            ))
          )}
        </View>

        <Text style={styles.sectionTitle}>{t(lang, 'expenses.chartCat')}</Text>
        <View style={styles.card}>
          {EXPENSE_CATEGORIES.map((c) => {
            const val = Number(expenseSummary?.byCategory?.[c.key] || 0);
            if (val <= 0) return null;
            return (
              <View key={c.key} style={[styles.rowBetween, { marginBottom: 3 }]}>
                <Text style={{ fontSize: 9 }}>{t(lang, `expenses.cat.${c.key}`)}</Text>
                <Text style={{ fontSize: 9 }}>{formatMoney(val, 'HKD')}</Text>
              </View>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>
          {t(lang, 'kpi.packing')} ({packedCount}/{packing.length})
        </Text>
        <View style={styles.card}>
          {unpacked.length === 0 ? (
            <Text style={{ fontSize: 9, color: '#0d9468' }}>All packed!</Text>
          ) : (
            unpacked.slice(0, 35).map((item, idx) => {
              const itemName = displayLocalizable(item.name, lang) || asDisplayStr(item.label);
              return (
                <Text key={item.id || idx} style={{ fontSize: 8.5, marginBottom: 2 }}>
                  □ {itemName} {item.qty ? `×${item.qty}` : ''}
                </Text>
              );
            })
          )}
        </View>

        <View style={styles.footer} fixed>
          <Text>{trip.title || 'Global Travel Pro'}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );

  const blob = await pdf(bookletDoc).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildSafeFilename(trip.title, 'booklet');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { filename: a.download, sizeBytes: blob.size };
}

/**
 * Generates a printable A4 Travel Memories Photo Book PDF using lazy @react-pdf/renderer.
 * Embeds local IndexedDB photos alongside vintage passport stamp headers & memory notes.
 */
export async function exportTripPhotoBookPdf({
  trip,
  lang = 'zh-HK',
  onProgress,
}: ExportTripPhotoBookOptions): Promise<ExportTripPhotoBookResult> {
  if (!trip) throw new Error('NO_TRIP');
  onProgress?.('loading');

  const { Document, Image: PdfImage, Page, Text, View, StyleSheet, Font, pdf } = await import(
    '@react-pdf/renderer'
  );
  await ensurePdfCjkFont(Font);
  onProgress?.('rendering');

  const days = trip.days || [];
  const totalStops = days.reduce((acc, d) => acc + (d.stops?.length || 0), 0);
  const totalKm = computeTripDistanceKm(days);
  const stamps = Array.isArray(trip.stamps) ? trip.stamps : [];
  const footprints = Array.isArray(trip.photoFootprints) ? trip.photoFootprints : [];

  // Build memory entries from stamps first, falling back to stops when no stamps exist
  const rawEntries: RawPhotoBookEntry[] =
    stamps.length > 0
      ? [...stamps]
          .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))
          .map((st) => ({
            id: st.id,
            title: st.title || 'Memory',
            country: String(asDisplayStr(st.country) || trip.country || 'JP').toUpperCase(),
            city: st.city || trip.region || '',
            date: st.date || trip.startDate || '',
            inkColor: st.inkColor || '#0b5cab',
            note: st.note || '',
            gpsVerified: Boolean(st.gpsVerified),
            mediaIds: Array.isArray(st.photoMediaIds)
              ? st.photoMediaIds
                  .filter((id): id is string => typeof id === 'string' && Boolean(id))
                  .slice(0, 4)
              : [],
          }))
      : days.flatMap((d, dIdx) =>
          (d.stops || []).map((stop, sIdx) => ({
            id: stop.id || `stop_${dIdx}_${sIdx}`,
            title: displayLocalizable(stop.name, lang) || `Stop ${sIdx + 1}`,
            country: String(trip.country || 'JP').toUpperCase(),
            city: trip.region || '',
            date: d.date || trip.startDate || '',
            inkColor: '#0b5cab',
            note: stop.highlights || stop.notes || '',
            gpsVerified: false,
            mediaIds: footprints
              .filter(
                (pf) =>
                  pf.dayIndex === dIdx && typeof pf.mediaId === 'string' && Boolean(pf.mediaId),
              )
              .slice(0, 2)
              .map((pf) => pf.mediaId as string),
          })),
        );

  // Hydrate referenced local IndexedDB photos
  const allMediaIds = new Set<string>();
  rawEntries.forEach((e) => e.mediaIds.forEach((id) => allMediaIds.add(id)));
  footprints.forEach((pf) => {
    if (pf?.mediaId) allMediaIds.add(pf.mediaId);
  });

  const mediaUrlMap = new Map<string, string>();
  for (const mid of allMediaIds) {
    const rec = await getMediaBlob(mid).catch(() => null);
    if (rec?.dataUrl && rec.dataUrl.startsWith('data:image/')) {
      mediaUrlMap.set(mid, rec.dataUrl);
    }
  }

  const entries: HydratedPhotoBookEntry[] = rawEntries.map((e) => ({
    ...e,
    photos: e.mediaIds
      .map((mid) => mediaUrlMap.get(mid))
      .filter((src): src is string => Boolean(src)),
  }));

  const styles = StyleSheet.create({
    coverPage: {
      fontFamily: CJK_FONT_FAMILY,
      padding: 42,
      backgroundColor: '#0b1e3d',
      justifyContent: 'space-between',
      color: '#ffffff',
    },
    coverFrame: {
      borderWidth: 2,
      borderColor: '#fbbf24',
      borderRadius: 12,
      padding: 28,
      backgroundColor: '#133163',
    },
    coverEyebrow: {
      fontSize: 10,
      letterSpacing: 1.8,
      color: '#fbbf24',
      marginBottom: 10,
    },
    coverTitle: {
      fontSize: 24,
      color: '#ffffff',
      marginBottom: 10,
    },
    coverSub: {
      fontSize: 11,
      color: '#cbd5e1',
      marginBottom: 4,
    },
    kpiRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginTop: 22,
    },
    kpiBox: {
      width: '47%',
      backgroundColor: '#1e3a6d',
      borderWidth: 1,
      borderColor: '#3b5998',
      borderRadius: 8,
      padding: 12,
    },
    kpiLabel: {
      fontSize: 8.5,
      color: '#93c5fd',
      marginBottom: 4,
    },
    kpiVal: {
      fontSize: 15,
      color: '#ffffff',
    },
    page: {
      fontFamily: CJK_FONT_FAMILY,
      fontSize: 9.5,
      color: '#0f172a',
      paddingTop: 30,
      paddingBottom: 34,
      paddingHorizontal: 30,
      backgroundColor: '#fdfbf7',
    },
    sectionTitle: {
      fontSize: 13.5,
      color: '#0b1e3d',
      borderBottomWidth: 1.5,
      borderBottomColor: '#d97706',
      paddingBottom: 4,
      marginBottom: 12,
    },
    memoryCard: {
      backgroundColor: '#ffffff',
      borderWidth: 1,
      borderColor: '#e2d9c8',
      borderRadius: 8,
      padding: 12,
      marginBottom: 12,
    },
    memoryHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
      gap: 8,
    },
    stampPill: {
      borderWidth: 1.5,
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 3,
      fontSize: 8,
    },
    memoryTitle: {
      fontSize: 12,
      color: '#0f172a',
    },
    memoryNote: {
      fontSize: 9,
      color: '#334155',
      marginTop: 4,
      lineHeight: 1.45,
    },
    photoGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 8,
    },
    photoItem: {
      width: '48%',
      height: 145,
      borderRadius: 6,
      objectFit: 'cover',
    },
    footer: {
      position: 'absolute',
      bottom: 16,
      left: 30,
      right: 30,
      flexDirection: 'row',
      justifyContent: 'space-between',
      fontSize: 7.5,
      color: '#94a3b8',
    },
  });

  const firstDate = days[0]?.date || trip.startDate || '';
  const lastDate = days[days.length - 1]?.date || firstDate;
  const dateRange = firstDate && lastDate && firstDate !== lastDate ? `${firstDate} → ${lastDate}` : firstDate;

  const photoBookDoc = (
    <Document title={`${trip.title || 'Travel'} Photo Book`} author="Global Travel Pro">
      <Page size="A4" style={styles.coverPage}>
        <View style={styles.coverFrame}>
          <Text style={styles.coverEyebrow}>GLOBAL TRAVEL PRO · MEMORIES PHOTO BOOK</Text>
          <Text style={styles.coverTitle}>{trip.title || 'Travel Memories'}</Text>
          <Text style={styles.coverSub}>
            {[String(trip.country || 'JP').toUpperCase(), trip.region || '', dateRange]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <View style={styles.kpiRow}>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>{t(lang, 'kpi.daysStops')}</Text>
              <Text style={styles.kpiVal}>
                {days.length}D · {totalStops}
              </Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>{t(lang, 'passport.statStamps')}</Text>
              <Text style={styles.kpiVal}>{stamps.length}</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>{t(lang, 'kpi.distance')}</Text>
              <Text style={styles.kpiVal}>{totalKm} km</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>{t(lang, 'photoBook.kpiPhotos')}</Text>
              <Text style={styles.kpiVal}>{mediaUrlMap.size}</Text>
            </View>
          </View>
        </View>
        <Text style={{ fontSize: 8.5, color: '#94a3b8' }}>
          GLOBAL TRAVEL PRO · 100% LOCAL-FIRST PRINTABLE PHOTO BOOK
        </Text>
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.sectionTitle}>{t(lang, 'photoBook.memoriesHeading')}</Text>
        {entries.length === 0 ? (
          <Text style={{ fontSize: 9.5, color: '#64748b' }}>-</Text>
        ) : (
          entries.map((entry) => (
            <View key={entry.id} style={styles.memoryCard} wrap={false}>
              <View style={styles.memoryHeader}>
                <Text style={styles.memoryTitle}>{entry.title}</Text>
                <Text
                  style={[
                    styles.stampPill,
                    { borderColor: entry.inkColor, color: entry.inkColor },
                  ]}
                >
                  ★ {entry.country} · {entry.date || '----'}
                  {entry.gpsVerified ? ' · GPS' : ''}
                </Text>
              </View>
              {entry.city ? (
                <Text style={{ fontSize: 8, color: '#64748b' }}>{entry.city}</Text>
              ) : null}
              {entry.note ? <Text style={styles.memoryNote}>{entry.note}</Text> : null}
              {entry.photos.length > 0 && (
                <View style={styles.photoGrid}>
                  {entry.photos.map((src, idx) => (
                    <PdfImage key={idx} src={src} style={styles.photoItem} />
                  ))}
                </View>
              )}
            </View>
          ))
        )}
        <View style={styles.footer} fixed>
          <Text>{trip.title || 'Global Travel Pro'} · Photo Book</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );

  const blob = await pdf(photoBookDoc).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildSafeFilename(trip.title, 'photobook');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { filename: a.download, sizeBytes: blob.size, photoCount: mediaUrlMap.size };
}
