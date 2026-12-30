import { Building2, Plane } from 'lucide-react';
import { formatMoney } from '../utils/currency';
import { t } from '../utils/i18n';

function getFlightStatusTagClass(status) {
  if (status === 'cancelled') return 'tag tag-red';
  if (status === 'delayed') return 'tag tag-amber';
  if (status === 'boarding') return 'tag tag-blue';
  return 'tag tag-green';
}

export default function FlightsHotelsCard({ lang, trip, onOpenAviation }) {
  const flights = trip?.flights || [];
  const accommodations = trip?.accommodations || [];

  if (flights.length === 0 && accommodations.length === 0) return null;

  return (
    <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <strong style={{ fontSize: 13 }}>{t(lang, 'bookings.title')}</strong>
        <div className="pill-row">
          {flights.length > 0 && (
            <span className="tag tag-blue num">
              <Plane size={11} /> {flights.length}
            </span>
          )}
          {accommodations.length > 0 && (
            <span className="tag tag-purple num">
              <Building2 size={11} /> {accommodations.length}
            </span>
          )}
          {onOpenAviation && (
            <button type="button" className="btn btn-xs" onClick={onOpenAviation}>
              <Plane size={11} />
              <span>{t(lang, 'nav.aviationShort')}</span>
            </button>
          )}
        </div>
      </div>

      {flights.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {flights.map((fl) => {
            const statusKey = fl.status || 'scheduled';
            const statusLabel =
              statusKey === 'delayed' && Number(fl.delayMin) > 0
                ? `${t(lang, 'aviation.status.delayed')} +${Number(fl.delayMin)}m`
                : t(lang, `aviation.status.${statusKey}`) !== `aviation.status.${statusKey}`
                  ? t(lang, `aviation.status.${statusKey}`)
                  : statusKey;
            const metaLine = [
              fl.terminal ? `T${String(fl.terminal).replace(/^T/i, '')}` : '',
              fl.gate ? `Gate ${fl.gate}` : '',
              fl.aircraftType || '',
              fl.bookingRef ? `#${fl.bookingRef}` : '',
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={fl.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 9px',
                  borderRadius: 7,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  fontSize: 11.5,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, color: '#0b5cab' }}>
                    <Plane size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    {fl.flightNo} {fl.airline ? `· ${fl.airline}` : ''}
                  </div>
                  <div className="num" style={{ color: '#334155', marginTop: 2 }}>
                    {fl.from} → {fl.to} · {fl.date} {fl.depTime}
                    {fl.arrTime ? `–${fl.arrTime}` : ''}
                  </div>
                  {metaLine && (
                    <div className="num" style={{ color: '#475569', fontSize: 11, marginTop: 2 }}>
                      {metaLine}
                    </div>
                  )}
                  {fl.returnDate && (
                    <div className="num" style={{ color: '#64748b', fontSize: 11 }}>
                      {t(lang, 'bookings.returnFlight')}: {fl.returnDate} {fl.returnDepTime}
                      {fl.returnArrTime ? `–${fl.returnArrTime}` : ''}
                    </div>
                  )}
                </div>
                <span className={getFlightStatusTagClass(statusKey)} style={{ flexShrink: 0 }}>
                  {statusLabel}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {accommodations.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {accommodations.map((acc) => (
            <div
              key={acc.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 8,
                padding: '6px 9px',
                borderRadius: 7,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                fontSize: 11.5,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, color: '#5b21b6' }}>
                  <Building2 size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  {acc.name}
                </div>
                {acc.address && (
                  <div style={{ color: '#475569', marginTop: 2 }}>{acc.address}</div>
                )}
                <div className="num" style={{ color: '#64748b', marginTop: 2 }}>
                  {acc.checkIn} → {acc.checkOut}
                </div>
              </div>
              {acc.priceHkd > 0 && (
                <span className="tag tag-purple num">{formatMoney(acc.priceHkd, 'HKD')}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
