import { useState } from 'react';
import { Calculator, Languages, RefreshCw, X } from 'lucide-react';
import { PHRASEBOOK_CARDS } from '../data/phrasebookData';
import {
  CURRENCY_CODES,
  CURRENCY_META,
  PRIMARY_CURRENCY_CODES,
  computeTaxFreeJapan,
  convertCurrency,
  formatMoney,
} from '../utils/currency';
import { pickLocalized, t } from '../utils/i18n';

const QUICK_JPY = [500, 1000, 3000, 5000, 10000, 30000];

export default function ToolsPanel({
  lang,
  tripDefaultCurrency = 'JPY',
  fxState,
  effectiveRates,
  customJpyPerHkd,
  onSetCustomJpyRate,
  onRefreshFx,
}) {
  const [fxAmount, setFxAmount] = useState(5000);
  const [fxFrom, setFxFrom] = useState(tripDefaultCurrency || 'JPY');
  const [showAllCurrencies, setShowAllCurrencies] = useState(false);

  // Tax-Free calculator
  const [taxPrice, setTaxPrice] = useState(11000);
  const [taxIncluded, setTaxIncluded] = useState(true);
  const [couponPct, setCouponPct] = useState(5);
  const [cardFeePct, setCardFeePct] = useState(1.95);

  // Phrasebook
  const [phraseCat, setPhraseCat] = useState('all');
  const [activePhrase, setActivePhrase] = useState(null);

  const taxResult = computeTaxFreeJapan({
    priceJpy: taxPrice,
    isTaxIncluded: taxIncluded,
    couponPct,
    cardFeePct,
    jpyPerHkd: effectiveRates.JPY,
  });

  const filteredPhrases = PHRASEBOOK_CARDS.filter(
    (p) => phraseCat === 'all' || p.cat === phraseCat,
  );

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
                style={highlight ? { borderColor: '#93c5fd', background: '#f8fbff' } : undefined}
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
            <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569' }}>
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
          <Calculator size={16} color="#0b5cab" />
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
          <div className="stat-box" style={{ borderColor: '#93c5fd', background: '#f8fbff' }}>
            <div className="stat-label">{t(lang, 'tools.taxNetHkd')}</div>
            <div className="stat-val num" style={{ color: '#0b5cab' }}>
              {formatMoney(taxResult.netHkd, 'HKD')}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">{t(lang, 'tools.taxSaved')}</div>
            <div className="stat-val num" style={{ color: '#0d9468' }}>
              ¥{taxResult.savedJpy.toLocaleString()} ({formatMoney(taxResult.savedHkd, 'HKD')})
            </div>
          </div>
        </div>
      </div>

      {/* Japan Point-and-Speak Phrasebook */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Languages size={16} color="#0b5cab" />
          <div>
            <h3 className="panel-title">{t(lang, 'tools.phraseTitle')}</h3>
            <p className="panel-subtitle">{t(lang, 'tools.phraseSubtitle')}</p>
          </div>
        </div>

        <div className="pill-scroll">
          {['all', 'dining', 'allergy', 'shopping', 'transit', 'emergency'].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`pill-btn ${phraseCat === cat ? 'active' : ''}`}
              onClick={() => setPhraseCat(cat)}
            >
              {t(lang, `tools.phraseCat.${cat}`)}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {filteredPhrases.map((card) => (
            <button
              key={card.id}
              type="button"
              className="phrase-card"
              onClick={() => setActivePhrase(card)}
            >
              <div className="phrase-jp">{card.jp}</div>
              <div className="phrase-romaji">{card.romaji}</div>
              <div className="phrase-meaning">{pickLocalized(card.meaning, lang)}</div>
            </button>
          ))}
        </div>
      </div>

      {activePhrase && (
        <div className="modal-backdrop" onClick={() => setActivePhrase(null)}>
          <div className="modal-card narrow" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>{t(lang, `tools.phraseCat.${activePhrase.cat}`)}</strong>
              <button type="button" className="btn btn-icon" onClick={() => setActivePhrase(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center', padding: '24px 18px' }}>
              <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.4, color: '#0f172a' }}>
                {activePhrase.jp}
              </div>
              <div style={{ fontSize: 13.5, color: '#0b5cab', fontWeight: 600 }}>
                {activePhrase.romaji}
              </div>
              <div style={{ fontSize: 14, color: '#475569', marginTop: 6 }}>
                {pickLocalized(activePhrase.meaning, lang)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
