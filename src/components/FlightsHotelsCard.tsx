import { useState } from 'react';
import { Building2, Plane, Ticket } from 'lucide-react';
import type { FlightRecord, LangCode, Trip } from '../types/travel';
import { formatMoney } from '../utils/currency';
import { t } from '../utils/i18n';
import BoardingPassModal from './BoardingPassModal';

export interface FlightsHotelsCardProps {
  lang: LangCode;
  trip: Trip | null | undefined;
  onOpenAviation?: () => void;
  onUpdateTripFlights?: (nextFlights: FlightRecord[]) => void;
  onNotify?: (message: string) => void;
}

function asText(val: unknown): string {
  if (val == null) return '';
  return String(val);
}

function getFlightStatusTagClass(status: string): string {
  if (status === 'cancelled') return 'tag tag-red';
  if (status === 'delayed') return 'tag tag-amber';
  if (status === 'boarding') return 'tag tag-blue';
  return 'tag tag-green';
}

export default function FlightsHotelsCard({
  lang,
  trip,
  onOpenAviation,
  onUpdateTripFlights,
  onNotify,
}: FlightsHotelsCardProps) {
  const flights = trip?.flights || [];
  const accommodations = trip?.accommodations || [];
  const [activeBpFlightId, setActiveBpFlightId] = useState('');

  if (flights.length === 0 && accommodations.length === 0) return null;

  const activeBpFlight = flights.find((f) => f.id === activeBpFlightId) || null;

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
            const statusKey = asText(fl.status) || 'scheduled';
            const statusLabel =
              statusKey === 'delayed' && Number(fl.delayMin) > 0
                ? `${t(lang, 'aviation.status.delayed')} +${Number(fl.delayMin)}m`
                : t(lang, `aviation.status.${statusKey}`) !== `aviation.status.${statusKey}`
                  ? t(lang, `aviation.status.${statusKey}`)
                  : statusKey;
            const terminal = asText(fl.terminal);
            const gate = asText(fl.gate);
            const aircraftType = asText(fl.aircraftType);
            const fromCode = asText(fl.from);
            const toCode = asText(fl.to);
            const returnDate = asText(fl.returnDate);
            const returnDepTime = asText(fl.returnDepTime);
            const returnArrTime = asText(fl.returnArrTime);
            const metaLine = [
              terminal ? `T${terminal.replace(/^T/i, '')}` : '',
              gate ? `Gate ${gate}` : '',
              fl.boardingPassNote || '',
              aircraftType || '',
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
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-light)',
                  fontSize: 11.5,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, color: 'var(--accent-text)' }}>
                    <Plane size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    {fl.flightNo} {fl.airline ? `· ${fl.airline}` : ''}
                  </div>
                  <div className="num" style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                    {fromCode} → {toCode} · {fl.date} {fl.depTime}
                    {fl.arrTime ? `–${fl.arrTime}` : ''}
                  </div>
                  {metaLine && (
                    <div className="num" style={{ color: 'var(--text-secondary)', fontSize: 11, marginTop: 2 }}>
                      {metaLine}
                    </div>
                  )}
                  {returnDate && (
                    <div className="num" style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                      {t(lang, 'bookings.returnFlight')}: {returnDate} {returnDepTime}
                      {returnArrTime ? `–${returnArrTime}` : ''}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
                  <span className={getFlightStatusTagClass(statusKey)}>
                    {statusLabel}
                  </span>
                  {(fl.boardingPassMediaId || onUpdateTripFlights) && (
                    <button
                      type="button"
                      className="btn btn-xs"
                      style={
                        fl.boardingPassMediaId
                          ? {
                              borderColor: 'var(--live-green-border)',
                              color: 'var(--live-green-text)',
                              background: 'var(--live-green-bg)',
                              fontWeight: 700,
                            }
                          : undefined
                      }
                      onClick={() => setActiveBpFlightId(fl.id)}
                    >
                      <Ticket size={11} />
                      <span>{t(lang, 'aviation.boardingPassBtn')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {accommodations.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {accommodations.map((acc) => {
            const priceHkd = Number(acc.priceHkd) || 0;
            return (
              <div
                key={acc.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '6px 9px',
                  borderRadius: 7,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-light)',
                  fontSize: 11.5,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, color: 'var(--purple-text)' }}>
                    <Building2 size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    {acc.name}
                  </div>
                  {acc.address && (
                    <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>{acc.address}</div>
                  )}
                  <div className="num" style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                    {acc.checkIn} → {acc.checkOut}
                  </div>
                </div>
                {priceHkd > 0 && (
                  <span className="tag tag-purple num">{formatMoney(priceHkd, 'HKD')}</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <BoardingPassModal
        lang={lang}
        isOpen={Boolean(activeBpFlight)}
        flight={activeBpFlight}
        tripId={trip?.id || ''}
        onClose={() => setActiveBpFlightId('')}
        onUpdateFlight={
          onUpdateTripFlights
            ? (updatedFl: FlightRecord) => {
                const nextList = flights.map((f) => (f.id === updatedFl.id ? updatedFl : f));
                onUpdateTripFlights(nextList);
              }
            : null
        }
        onNotify={onNotify}
      />
    </div>
  );
}
