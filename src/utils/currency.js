export const CURRENCY_META = {
  HKD: { code: 'HKD', symbol: 'HK$', decimals: 2, label: '港幣 HKD' },
  JPY: { code: 'JPY', symbol: '¥', decimals: 0, label: '日圓 JPY' },
  TWD: { code: 'TWD', symbol: 'NT$', decimals: 0, label: '台幣 TWD' },
  CNY: { code: 'CNY', symbol: '¥', decimals: 2, label: '人民幣 CNY' },
  KRW: { code: 'KRW', symbol: '₩', decimals: 0, label: '韓圜 KRW' },
  USD: { code: 'USD', symbol: 'US$', decimals: 2, label: '美元 USD' },
  EUR: { code: 'EUR', symbol: '€', decimals: 2, label: '歐元 EUR' },
  GBP: { code: 'GBP', symbol: '£', decimals: 2, label: '英鎊 GBP' },
};

export const CURRENCY_CODES = Object.keys(CURRENCY_META);

export const DEFAULT_FX_FROM_HKD = {
  HKD: 1,
  JPY: 19.65,
  TWD: 4.18,
  CNY: 0.93,
  KRW: 179.5,
  USD: 0.1285,
  EUR: 0.119,
  GBP: 0.101,
};

export function getEffectiveRates(ratesFromHkd, customJpyPerHkd = null) {
  const merged = { ...DEFAULT_FX_FROM_HKD, ...(ratesFromHkd || {}), HKD: 1 };
  const parsedCustom = Number(customJpyPerHkd);
  if (Number.isFinite(parsedCustom) && parsedCustom > 0) {
    merged.JPY = parsedCustom;
  }
  return merged;
}

export function convertCurrency(amount, fromCode, toCode, ratesFromHkd) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  if (fromCode === toCode) return num;
  const rates = { ...DEFAULT_FX_FROM_HKD, ...(ratesFromHkd || {}), HKD: 1 };
  const fromRate = rates[fromCode] || 1;
  const toRate = rates[toCode] || 1;
  const hkd = fromCode === 'HKD' ? num : num / fromRate;
  return toCode === 'HKD' ? hkd : hkd * toRate;
}

export function formatMoney(amount, currency = 'HKD') {
  const meta = CURRENCY_META[currency] || CURRENCY_META.HKD;
  const num = Number(amount);
  if (!Number.isFinite(num)) return `${meta.symbol}0`;
  const absFormatted = Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });
  return `${num < 0 ? '-' : ''}${meta.symbol}${absFormatted}`;
}

export function computeTaxFreeJapan({
  priceJpy = 0,
  isTaxIncluded = true,
  couponPct = 0,
  cardFeePct = 0,
  jpyPerHkd = DEFAULT_FX_FROM_HKD.JPY,
}) {
  const raw = Math.max(0, Number(priceJpy) || 0);
  const coupon = Math.min(50, Math.max(0, Number(couponPct) || 0));
  const cardPct = Number(cardFeePct) || 0;
  const rate = Number(jpyPerHkd) > 0 ? Number(jpyPerHkd) : DEFAULT_FX_FROM_HKD.JPY;

  const exTaxBase = isTaxIncluded ? raw / 1.1 : raw;
  const fullTaxIncluded = isTaxIncluded ? raw : raw * 1.1;
  const eligible = exTaxBase >= 5000;

  const taxableBase = eligible ? exTaxBase : fullTaxIncluded;
  const afterCouponJpy = taxableBase * (1 - coupon / 100);
  const netJpy = Math.round(afterCouponJpy * (1 + cardPct / 100));
  const netHkd = netJpy / rate;
  const savedJpy = Math.max(0, Math.round(fullTaxIncluded - netJpy));

  return {
    eligible,
    exTaxBase: Math.round(exTaxBase),
    fullTaxIncluded: Math.round(fullTaxIncluded),
    netJpy,
    netHkd,
    savedJpy,
    savedHkd: savedJpy / rate,
  };
}
