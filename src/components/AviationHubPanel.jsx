import { useState } from 'react';
import { ExternalLink, Plane, Radio, Search, TowerControl } from 'lucide-react';
import { t } from '../utils/i18n';

const POPULAR_AIRPORT_CHIPS = ['HKG', 'NRT', 'HND', 'KIX', 'CTS', 'TPE', 'ICN', 'SIN', 'BKK', 'LHR', 'CDG', 'JFK'];

function sanitizeCode(raw, maxLen = 10) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, maxLen);
}

export default function AviationHubPanel({ lang, trip }) {
  const [subTab, setSubTab] = useState('flights');
  const [flightQuery, setFlightQuery] = useState('');
  const [airportQuery, setAirportQuery] = useState('HKG');

  const tripFlights = trip?.flights || [];
  const cleanFlight = sanitizeCode(flightQuery, 10);
  const cleanAirport = sanitizeCode(airportQuery, 4);

  const buildFlightLinks = (flightNo) => {
    const code = sanitizeCode(flightNo, 10);
    if (!code) return null;
    return {
      fr24: `https://www.flightradar24.com/data/flights/${encodeURIComponent(code.toLowerCase())}`,
      fa: `https://www.flightaware.com/live/flight/${encodeURIComponent(code)}`,
      google: `https://www.google.com/search?q=${encodeURIComponent(`${code} flight status`)}`,
    };
  };

  const quickFlightLinks = buildFlightLinks(cleanFlight);

  return (
    <div className="pane-scroll">
      {/* Sub-tab header */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="panel-title">{t(lang, 'aviation.title')}</h2>
            <p className="panel-subtitle">{t(lang, 'aviation.subtitle')}</p>
          </div>
          <span className="tag tag-blue">{t(lang, 'aviation.keylessBadge')}</span>
        </div>

        <div className="pill-row">
          <button
            type="button"
            id="aviation-subtab-flights"
            className={`pill-btn ${subTab === 'flights' ? 'active' : ''}`}
            onClick={() => setSubTab('flights')}
          >
            <Plane size={13} />
            <span>{t(lang, 'aviation.tabFlights')}</span>
          </button>
          <button
            type="button"
            id="aviation-subtab-airports"
            className={`pill-btn ${subTab === 'airports' ? 'active' : ''}`}
            onClick={() => setSubTab('airports')}
          >
            <TowerControl size={13} />
            <span>{t(lang, 'aviation.tabAirports')}</span>
          </button>
        </div>
      </div>

      {subTab === 'flights' && (
        <>
          {/* Quick Flight Number Status Lookup */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Search size={15} color="#0b5cab" />
              <h3 className="panel-title">{t(lang, 'aviation.flightLookupTitle')}</h3>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'aviation.flightLookupHint')}
            </p>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                id="aviation-flight-input"
                type="text"
                className="input num"
                value={flightQuery}
                onChange={(e) => setFlightQuery(e.target.value)}
                placeholder="CX504 / NH860 / JL26 / BA28"
              />
            </div>

            {quickFlightLinks && (
              <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                <a
                  href={quickFlightLinks.fr24}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-primary"
                >
                  <span>Flightradar24 ({cleanFlight})</span>
                  <ExternalLink size={12} />
                </a>
                <a
                  href={quickFlightLinks.fa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                >
                  <span>FlightAware</span>
                  <ExternalLink size={12} />
                </a>
                <a
                  href={quickFlightLinks.google}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                >
                  <span>Google Status</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            )}
          </div>

          {/* Active Trip Flights */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>{t(lang, 'aviation.tripFlightsTitle')}</strong>
              <span className="tag tag-blue num">{tripFlights.length}</span>
            </div>

            {tripFlights.length === 0 ? (
              <p className="panel-subtitle" style={{ margin: 0 }}>
                {t(lang, 'aviation.noTripFlights')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {tripFlights.map((fl) => {
                  const links = buildFlightLinks(fl.flightNo);
                  return (
                    <div
                      key={fl.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        fontSize: 12,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div style={{ fontWeight: 800, color: '#0b5cab' }}>
                          <Plane size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                          {fl.flightNo} {fl.airline ? `· ${fl.airline}` : ''}
                        </div>
                        <span className="tag tag-green">{fl.status || 'scheduled'}</span>
                      </div>
                      <div className="num" style={{ color: '#334155' }}>
                        {fl.from} → {fl.to} · {fl.date} {fl.depTime}
                        {fl.arrTime ? `–${fl.arrTime}` : ''}
                      </div>
                      {links && (
                        <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                          <a href={links.fr24} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                            <span>Flightradar24</span>
                            <ExternalLink size={11} />
                          </a>
                          <a href={links.fa} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                            <span>FlightAware</span>
                            <ExternalLink size={11} />
                          </a>
                          <a href={links.google} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                            <span>Google</span>
                            <ExternalLink size={11} />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming Phase 4 ADS-B Notice */}
          <div className="panel-card" style={{ background: '#f8fbff', borderColor: '#bfdbfe' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Radio size={14} color="#0b5cab" />
              <strong style={{ fontSize: 12.5, color: '#0b5cab' }}>{t(lang, 'aviation.phase4Title')}</strong>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'aviation.phase4Desc')}
            </p>
          </div>
        </>
      )}

      {subTab === 'airports' && (
        <>
          {/* Global Airport Delay & Board Hub */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <h3 className="panel-title">{t(lang, 'aviation.airportLookupTitle')}</h3>
              <a
                href="https://www.flightaware.com/live/cancelled/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-xs btn-primary"
              >
                <span>{t(lang, 'aviation.globalDelayBoard')}</span>
                <ExternalLink size={11} />
              </a>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'aviation.airportLookupHint')}
            </p>

            <input
              id="aviation-airport-input"
              type="text"
              className="input num"
              value={airportQuery}
              onChange={(e) => setAirportQuery(e.target.value)}
              placeholder="IATA / ICAO (e.g. HKG, NRT, LHR, VHHH)"
            />

            <div className="pill-scroll">
              {POPULAR_AIRPORT_CHIPS.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`pill-btn num ${cleanAirport === code ? 'active' : ''}`}
                  onClick={() => setAirportQuery(code)}
                >
                  {code}
                </button>
              ))}
            </div>

            {cleanAirport.length >= 3 && (
              <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                <a
                  href={`https://www.flightradar24.com/data/airports/${encodeURIComponent(cleanAirport.toLowerCase())}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-primary"
                >
                  <span>FR24 {cleanAirport} {t(lang, 'aviation.airportDelaysBtn')}</span>
                  <ExternalLink size={12} />
                </a>
                <a
                  href={`https://www.flightaware.com/live/airport/${encodeURIComponent(cleanAirport)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                >
                  <span>FlightAware ({cleanAirport})</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            )}
          </div>

          {/* Upcoming Phase 3 Offline Airports Notice */}
          <div className="panel-card" style={{ background: '#f8fbff', borderColor: '#bfdbfe' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <TowerControl size={14} color="#0b5cab" />
              <strong style={{ fontSize: 12.5, color: '#0b5cab' }}>{t(lang, 'aviation.phase3Title')}</strong>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'aviation.phase3Desc')}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
