import { useMemo, useState } from 'react';
import { Calendar, Flame, Globe, MapPin, Stamp } from 'lucide-react';
import { iso2ToFlag } from '../services/destinationGuideService';
import type { LangCode, Trip, UserProfile } from '../types/travel';
import { t } from '../utils/i18n';
import { buildTravelCalendarModel, type PassportTripLike } from '../utils/passportEngine';

interface TripPillColor {
  bg: string;
  border: string;
  text: string;
}

const TRIP_PILL_COLORS: readonly TripPillColor[] = [
  { bg: 'var(--info-bg)', border: 'var(--info-border)', text: 'var(--info-text)' },
  { bg: 'var(--live-green-bg)', border: 'var(--live-green-border)', text: 'var(--live-green-text)' },
  { bg: 'var(--warn-amber-bg-strong)', border: 'var(--warn-amber-border)', text: 'var(--warn-amber-text)' },
  { bg: 'var(--purple-bg)', border: 'var(--purple-border)', text: 'var(--purple-text)' },
  { bg: 'var(--danger-red-bg)', border: 'var(--danger-red-border)', text: 'var(--danger-red-text)' },
];

function formatMonthLabel(monthNum: number, lang: LangCode): string {
  try {
    const locale =
      lang === 'zh-HK'
        ? 'zh-Hant-HK'
        : lang === 'zh-CN'
          ? 'zh-Hans-CN'
          : lang === 'ja'
            ? 'ja-JP'
            : lang === 'ko'
              ? 'ko-KR'
              : 'en-US';
    return new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2026, monthNum - 1, 1)),
    );
  } catch {
    return `${monthNum}M`;
  }
}

export interface TravelCalendarViewProps {
  lang: LangCode;
  trips?: ReadonlyArray<Trip | PassportTripLike>;
  activeTripId?: string;
  userProfile?: Partial<UserProfile> | null;
  onSelectTrip?: (tripId: string) => void;
  onUpdateUserProfile?: (patch: Partial<UserProfile>) => void;
}

const CURRENT_UTC_YEAR = new Date().getUTCFullYear();

export default function TravelCalendarView({
  lang,
  trips = [],
  activeTripId = '',
  userProfile = {},
  onSelectTrip,
  onUpdateUserProfile,
}: TravelCalendarViewProps) {
  const defaultYear = useMemo<number>(() => {
    const active = (trips || []).find((tr) => tr.id === activeTripId);
    const activeStart = active?.days?.[0]?.date || active?.startDate || '';
    const m = String(activeStart).match(/^(\d{4})-/);
    if (m) return Number(m[1]);
    return CURRENT_UTC_YEAR;
  }, [trips, activeTripId]);

  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  const model = useMemo(
    () => buildTravelCalendarModel(trips, userProfile, selectedYear ?? defaultYear),
    [trips, userProfile, selectedYear, defaultYear],
  );

  const tripColorById = useMemo<Map<string | undefined, TripPillColor>>(() => {
    const map = new Map<string | undefined, TripPillColor>();
    let idx = 0;
    model.months.forEach((m) => {
      m.trips.forEach((tr) => {
        if (!map.has(tr.id)) {
          map.set(tr.id, TRIP_PILL_COLORS[idx % TRIP_PILL_COLORS.length]);
          idx += 1;
        }
      });
    });
    return map;
  }, [model]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Year Switcher + Annual Summary Card */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={15} color="var(--accent-text)" />
            <strong style={{ fontSize: 13 }}>{t(lang, 'passport.calendarTitle')}</strong>
          </div>
          <div className="pill-row" style={{ flexWrap: 'wrap' }}>
            {model.availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                id={`calendar-year-${yr}`}
                className={`pill-btn num ${model.selectedYear === yr ? 'active' : ''}`}
                onClick={() => setSelectedYear(yr)}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>

        {/* 4-stat Annual KPI strip */}
        <div className="grid-4" style={{ gap: 6 }}>
          <div className="stat-box" style={{ padding: '6px 8px' }}>
            <div className="stat-label">{t(lang, 'passport.calStatTrips')}</div>
            <div className="stat-val num" style={{ fontSize: 14, color: 'var(--accent-text)' }}>
              {model.stats.totalTrips}
            </div>
          </div>
          <div className="stat-box" style={{ padding: '6px 8px' }}>
            <div className="stat-label">{t(lang, 'passport.calStatDays')}</div>
            <div className="stat-val num" style={{ fontSize: 14, color: 'var(--live-green-text)' }}>
              {model.stats.totalDays}D
            </div>
          </div>
          <div className="stat-box" style={{ padding: '6px 8px' }}>
            <div className="stat-label">{t(lang, 'passport.calStatCountries')}</div>
            <div className="stat-val num" style={{ fontSize: 14 }}>
              {model.stats.countryCount}
            </div>
          </div>
          <div className="stat-box" style={{ padding: '6px 8px' }}>
            <div className="stat-label">{t(lang, 'passport.calStatPeak')}</div>
            <div className="stat-val num" style={{ fontSize: 13, color: 'var(--warn-amber-text)' }}>
              {model.stats.busiestMonth
                ? `${formatMonthLabel(model.stats.busiestMonth.month, lang)} (${model.stats.busiestMonth.days}D)`
                : '—'}
            </div>
          </div>
        </div>

        {/* Country flags & home-exclusion indicator */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <div className="pill-row" style={{ flexWrap: 'wrap' }}>
            {model.stats.visitedCountries.length > 0 ? (
              model.stats.visitedCountries.map((iso) => (
                <span key={iso} className="tag tag-green num" style={{ fontSize: 11 }}>
                  {iso2ToFlag(iso)} {iso}
                </span>
              ))
            ) : (
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                {t(lang, 'passport.calEmptyYear', { year: model.selectedYear })}
              </span>
            )}
          </div>

          {userProfile?.homeCountry && onUpdateUserProfile && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(userProfile.includeHomeInStats)}
                onChange={(e) => onUpdateUserProfile({ includeHomeInStats: e.target.checked })}
              />
              <span>
                {t(lang, 'passport.includeHomeLabel')} ({iso2ToFlag(userProfile.homeCountry)} {userProfile.homeCountry})
              </span>
            </label>
          )}
        </div>
      </div>

      {/* 12-Month Calendar Grid */}
      <div id="passport-calendar-grid" className="passport-calendar-grid">
        {model.months.map((m) => {
          const hasTrips = m.trips.length > 0;
          const isBusiest = model.stats.busiestMonth?.month === m.month && m.travelDays > 0;
          return (
            <div
              key={m.month}
              className={`passport-month-card ${hasTrips ? 'has-trips' : ''} ${isBusiest ? 'is-peak' : ''}`}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                <strong style={{ fontSize: 12, color: hasTrips ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                  {formatMonthLabel(m.month, lang)}
                </strong>
                {hasTrips ? (
                  <span
                    className={`tag num ${isBusiest ? 'tag-amber' : 'tag-blue'}`}
                    style={{ fontSize: 10, padding: '1px 5px' }}
                  >
                    {isBusiest && <Flame size={9} />}
                    {m.travelDays}D
                  </span>
                ) : (
                  <span className="num" style={{ fontSize: 10, color: 'var(--text-muted)', opacity: 0.7 }}>
                    {String(m.month).padStart(2, '0')}
                  </span>
                )}
              </div>

              {hasTrips ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                  {m.trips.map((tr) => {
                    const palette = tripColorById.get(tr.id) || TRIP_PILL_COLORS[0];
                    const isActive = tr.id === activeTripId;
                    const dayRange =
                      tr.startDay === tr.endDay
                        ? `${tr.startDay}`
                        : `${tr.startDay}–${tr.endDay}`;
                    return (
                      <button
                        key={`${m.month}_${tr.id}`}
                        type="button"
                        className="passport-cal-trip-btn"
                        style={{
                          background: palette.bg,
                          borderColor: isActive ? palette.text : palette.border,
                          color: palette.text,
                          boxShadow: isActive ? `0 0 0 1px ${palette.text}` : undefined,
                        }}
                        onClick={() => {
                          if (tr.id) onSelectTrip?.(tr.id);
                        }}
                        title={tr.title}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                          <span style={{ flexShrink: 0 }}>{iso2ToFlag(tr.country)}</span>
                          <span
                            style={{
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {tr.title}
                          </span>
                        </div>
                        <div
                          className="num"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            fontSize: 10,
                            opacity: 0.85,
                            marginTop: 1,
                          }}
                        >
                          <span>
                            {m.month}/{dayRange}
                          </span>
                          {tr.stampCount > 0 && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                              <Stamp size={9} /> {tr.stampCount}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 'auto', paddingTop: 6 }}>
                  <Globe size={11} style={{ verticalAlign: 'middle', opacity: 0.55 }} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {model.stats.excludedHomeTripCount > 0 && (
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
          <MapPin size={12} />
          <span>
            {t(lang, 'passport.calExcludedHomeHint', { n: model.stats.excludedHomeTripCount })}
          </span>
        </div>
      )}
    </div>
  );
}
