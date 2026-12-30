import { formatMoney } from './currency.js';
import { EXPENSE_CATEGORIES, computeSettlements } from './expenses.js';
import { computeTripDistanceKm } from './geo.js';
import { t } from './i18n.js';

const CJK_FONT_FAMILY = 'NotoSansTCBooklet';
const CJK_FONT_URL =
  'https://fonts.gstatic.com/s/notosanstc/v36/-nFuOG829Oofr2wohFbTp9ifNAn722rq0MXz76Cy_Co.ttf';

let fontRegistered = false;

function buildSafeFilename(title = 'trip') {
  const clean = String(title || 'jp-travel-trip')
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${clean || 'jp-travel-trip'}-booklet.pdf`;
}

export async function exportTripBookletPdf({
  trip,
  lang = 'zh-HK',
  expenseSummary,
  ratesFromHkd = {},
  onProgress,
}) {
  if (!trip) throw new Error('NO_TRIP');
  onProgress?.('loading');

  const { Document, Page, Text, View, StyleSheet, Font, pdf } = await import('@react-pdf/renderer');

  if (!fontRegistered) {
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
      const err = new Error('OFFLINE_FONT');
      err.code = 'OFFLINE_FONT';
      throw err;
    }
  }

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
              {flights.map((fl, i) => (
                <View key={fl.id || i} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={{ fontSize: 10, color: '#0f172a' }}>
                      {fl.flightNo || ''} · {fl.from || ''} → {fl.to || ''}
                    </Text>
                    {fl.bookingCode ? <Text style={styles.badge}>{fl.bookingCode}</Text> : null}
                  </View>
                  <Text style={styles.stopSub}>
                    {[fl.date, fl.departTime, fl.arriveTime ? `→ ${fl.arriveTime}` : '', fl.airline]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {hotels.length > 0 && (
            <View style={{ marginTop: 8 }}>
              <Text style={styles.sectionTitle}>{t(lang, 'summary.pdfHotels')}</Text>
              {hotels.map((h, i) => (
                <View key={h.id || i} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={{ fontSize: 10, color: '#0f172a' }}>{h.name || ''}</Text>
                    {h.bookingCode ? <Text style={styles.badge}>{h.bookingCode}</Text> : null}
                  </View>
                  <Text style={styles.stopSub}>
                    {[h.checkIn ? `${h.checkIn} ~ ${h.checkOut || ''}` : '', h.address]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              ))}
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
              (d.stops || []).map((s, sIdx) => (
                <View key={s.id || sIdx} style={styles.stopRow}>
                  <Text style={styles.stopOrder}>#{sIdx + 1}</Text>
                  <Text style={styles.stopTime}>{s.time || '--:--'}</Text>
                  <View style={styles.stopBody}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.stopName}>{s.name || ''}</Text>
                      {s.bookingCode ? <Text style={styles.badge}>{s.bookingCode}</Text> : null}
                    </View>
                    {s.address || s.notes ? (
                      <Text style={styles.stopSub}>
                        {[s.address, s.notes].filter(Boolean).join(' · ')}
                      </Text>
                    ) : null}
                    {Number(s.estCostJpy) > 0 ? (
                      <Text style={styles.stopSub}>
                        Est. ¥{Number(s.estCostJpy).toLocaleString()}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))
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
            unpacked.slice(0, 35).map((item, idx) => (
              <Text key={item.id || idx} style={{ fontSize: 8.5, marginBottom: 2 }}>
                □ {item.name || item.label || ''} {item.qty ? `×${item.qty}` : ''}
              </Text>
            ))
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
  a.download = buildSafeFilename(trip.title);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { filename: a.download, sizeBytes: blob.size };
}
