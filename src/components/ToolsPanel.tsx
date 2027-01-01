import { useState } from 'react';
import { ArrowRight, Calculator, Languages, RefreshCw } from 'lucide-react';
import type { FxState, LangCode } from '../types/travel';
import {
  CURRENCY_CODES,
  CURRENCY_META,
  PRIMARY_CURRENCY_CODES,
  computeTaxFreeJapan,
  convertCurrency,
  formatMoney,
  type FxRatesMap,
} from '../utils/currency';
import { t } from '../utils/i18n';

const QUICK_JPY: readonly number[] = [500, 1000, 3000, 5000, 10000, 30000];

export interface ToolsPanelProps {
  lang: LangCode;
  tripDefaultCurrency?: string;
  fxState?: FxState | null;
  effectiveRates: FxRatesMap;
  customJpyPerHkd: string;
  onSetCustomJpyRate: (val: string) => void;
  onRefreshFx: () => void;
  onOpenGuideCulture?: () => void;
}

export default function ToolsPanel({
  lang,
  tripDefaultCurrency = 'JPY',
  fxState,
  effectiveRates,
  customJpyPerHkd,
  onSetCustomJpyRate,
  onRefreshFx,
  onOpenGuideCulture,
}: ToolsPanelProps) {
  const [fxAmount, setFxAmount] = useState<number | string>(5000);
  const [fxFrom, setFxFrom] = useState<string>(tripDefaultCurrency || 'JPY');
  const [showAllCurrencies, setShowAllCurrencies] = useState(false);

  // Tax-Free calculator
  const [taxPrice, setTaxPrice] = useState<number | string>(11000);
  const [taxIncluded, setTaxIncluded] = useState(true);
  const [couponPct, setCouponPct] = useState<number | string>(5);
  const [cardFeePct, setCardFeePct] = useState<number | string>(1.95);

  const taxResult = computeTaxFreeJapan({
    priceJpy: taxPrice,
    isTaxIncluded: taxIncluded,
    couponPct,
    cardFeePct,
    jpyPerHkd: effectiveRates.JPY,
  });

  const displayedCurrencies = showAllCurrencies
    ? CURRENCY_CODES
    : Array.from(
        new Set([
          ...PRIMARY_CURRENCY_CODES,
          ...(CURRENCY_META[tripDefaultCurrency] ? [tripDefaultCurrency] : []),
          ...(CURRENCY_META[fxFrom] ? [fxFrom] : []),
        ]),
      );

  return (
    <div className="pane-scroll">
      {/* Multi-Currency FX Converter */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="panel-title">{t(lang, 'tools.fxTitle')}</h2>
            <p className="panel-subtitle num">
              {fxState?.live ? t(lang, 'tools.fxLive') : t(lang, 'tools.fxOffline')} · {fxState?.source} ({fxState?.date})
            </p>
          </div>
          <button type="button" className="btn btn-xs" onClick={onRefreshFx}>
            <RefreshCw size={12} />
            <span>{t(lang, 'tools.fxRefresh')}</span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <input
            id="fx-amount-input"
            type="number"
            className="input num"
            value={fxAmount}
            onChange={(e) => setFxAmount(e.target.value)}
          />
          <select
            className="select"
            style={{ width: 130 }}
            value={fxFrom}
            onChange={(e) => setFxFrom(e.target.value)}
          >
            {CURRENCY_CODES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="pill-scroll">
          {QUICK_JPY.map((amt) => (
            <button
              key={amt}
              type="button"
              className="pill-btn num"
              onClick={() => {
                setFxFrom('JPY');
                setFxAmount(amt);
              }}
            >
              ¥{amt.toLocaleString()}
            </button>
          ))}
        </div>

        <div className="grid-4">
          {displayedCurrencies.map((code) => {
            const val = convertCurrency(fxAmount, fxFrom, code, effectiveRates);
            const highlight = code === 'HKD' || code === tripDefaultCurrency || code === fxFrom;
            return (
              <div
                key={code}
                className="stat-box"
                style={
                  highlight
                    ? { borderColor: 'var(--info-border)', background: 'var(--bg-selected)' }
                    : undefined
                }
              >
                <div className="stat-label">{CURRENCY_META[code].label}</div>
                <div className="stat-val num" style={{ fontSize: 13.5 }}>
                  {formatMoney(val, code)}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
              {t(lang, 'tools.fxCustomRate')}
            </label>
            <input
              type="number"
              step="0.01"
              className="input num"
              style={{ width: 110 }}
              value={customJpyPerHkd}
              placeholder={(fxState?.rates?.JPY || 19.65).toFixed(2)}
              onChange={(e) => onSetCustomJpyRate(e.target.value)}
            />
            {customJpyPerHkd && (
              <button type="button" className="btn btn-xs" onClick={() => onSetCustomJpyRate('')}>
                {t(lang, 'tools.fxReset')}
              </button>
            )}
          </div>
          <button
            type="button"
            id="fx-toggle-all-btn"
            className="btn btn-xs"
            onClick={() => setShowAllCurrencies((v) => !v)}
          >
            {showAllCurrencies
              ? t(lang, 'tools.fxShowLess')
              : t(lang, 'tools.fxShowAll', { n: CURRENCY_CODES.length })}
          </button>
        </div>
      </div>

      {/* Japan 10% Tax-Free Calculator */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Calculator size={16} color="var(--accent-text)" />
          <h3 className="panel-title">{t(lang, 'tools.taxTitle')}</h3>
        </div>

        <div className="grid-3">
          <div>
            <label className="form-label">{t(lang, 'tools.taxPriceJpy')}</label>
            <input
              id="taxfree-price-input"
              type="number"
              min={0}
              step={100}
              className="input num"
              value={taxPrice}
              onChange={(e) => setTaxPrice(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">{t(lang, 'tools.taxCoupon')}</label>
            <input
              type="number"
              min={0}
              max={50}
              step={1}
              className="input num"
              value={couponPct}
              onChange={(e) => setCouponPct(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">{t(lang, 'tools.taxCardFee')}</label>
            <input
              type="number"
              step="0.05"
              className="input num"
              value={cardFeePct}
              onChange={(e) => setCardFeePct(e.target.value)}
            />
          </div>
        </div>

        <div className="pill-row">
          <button
            type="button"
            className={`pill-btn ${taxIncluded ? 'active' : ''}`}
            onClick={() => setTaxIncluded(true)}
          >
            {t(lang, 'tools.taxIncluded')}
          </button>
          <button
            type="button"
            className={`pill-btn ${!taxIncluded ? 'active' : ''}`}
            onClick={() => setTaxIncluded(false)}
          >
            {t(lang, 'tools.taxExcluded')}
          </button>
          <span className={`tag ${taxResult.eligible ? 'tag-green' : 'tag-amber'}`}>
            {taxResult.eligible ? t(lang, 'tools.taxEligible') : t(lang, 'tools.taxNotEligible')}
          </span>
        </div>

        <div className="grid-3">
          <div className="stat-box">
            <div className="stat-label">{t(lang, 'tools.taxNetJpy')}</div>
            <div className="stat-val num">¥{taxResult.netJpy.toLocaleString()}</div>
          </div>
          <div className="stat-box" style={{ borderColor: 'var(--info-border)', background: 'var(--bg-selected)' }}>
            <div className="stat-label">{t(lang, 'tools.taxNetHkd')}</div>
            <div className="stat-val num" style={{ color: 'var(--accent-text)' }}>
              {formatMoney(taxResult.netHkd, 'HKD')}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">{t(lang, 'tools.taxSaved')}</div>
            <div className="stat-val num" style={{ color: 'var(--live-green)' }}>
              ¥{taxResult.savedJpy.toLocaleString()} ({formatMoney(taxResult.savedHkd, 'HKD')})
            </div>
          </div>
        </div>
      </div>

      {/* Shortcut to Upgraded 28-Country Phrasebook & Destination Guide */}
      <div
        className="panel-card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          background: 'var(--bg-selected)',
          borderColor: 'var(--info-border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 200 }}>
          <Languages size={18} color="var(--accent-text)" />
          <div>
            <h3 className="panel-title">{t(lang, 'tools.phraseTitle')}</h3>
            <p className="panel-subtitle">{t(lang, 'tools.phraseMovedHint')}</p>
          </div>
        </div>
        {onOpenGuideCulture && (
          <button
            type="button"
            id="tools-open-guide-btn"
            className="btn btn-sm btn-primary"
            onClick={onOpenGuideCulture}
          >
            <span>{t(lang, 'tools.phraseOpenGuideBtn')}</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </div>
  );
}
