export interface CurrencyMeta {
  code: string;
  symbol: string;
  decimals: number;
  label: string;
}

export type CurrencyCode =
  | 'HKD'
  | 'JPY'
  | 'TWD'
  | 'CNY'
  | 'KRW'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'MOP'
  | 'THB'
  | 'SGD'
  | 'MYR'
  | 'VND'
  | 'IDR'
  | 'PHP'
  | 'AUD'
  | 'NZD'
  | 'CAD'
  | 'CHF'
  | 'AED'
  | 'TRY'
  | 'ISK';

export type FxRatesMap = Record<string, number>;

export interface TaxFreeJapanParams {
  priceJpy?: number | string;
  isTaxIncluded?: boolean;
  couponPct?: number | string;
  cardFeePct?: number | string;
  jpyPerHkd?: number | string;
}

export interface TaxFreeJapanResult {
  eligible: boolean;
  exTaxBase: number;
  fullTaxIncluded: number;
  netJpy: number;
  netHkd: number;
  savedJpy: number;
  savedHkd: number;
}

export const CURRENCY_META: Record<string, CurrencyMeta> = {
  HKD: { code: 'HKD', symbol: 'HK$', decimals: 2, label: '港幣 HKD' },
  JPY: { code: 'JPY', symbol: '¥', decimals: 0, label: '日圓 JPY' },
  TWD: { code: 'TWD', symbol: 'NT$', decimals: 0, label: '台幣 TWD' },
  CNY: { code: 'CNY', symbol: '¥', decimals: 2, label: '人民幣 CNY' },
  KRW: { code: 'KRW', symbol: '₩', decimals: 0, label: '韓圜 KRW' },
  USD: { code: 'USD', symbol: 'US$', decimals: 2, label: '美元 USD' },
  EUR: { code: 'EUR', symbol: '€', decimals: 2, label: '歐元 EUR' },
  GBP: { code: 'GBP', symbol: '£', decimals: 2, label: '英鎊 GBP' },
  MOP: { code: 'MOP', symbol: 'MOP$', decimals: 2, label: '澳門元 MOP' },
  THB: { code: 'THB', symbol: '฿', decimals: 0, label: '泰銖 THB' },
  SGD: { code: 'SGD', symbol: 'S$', decimals: 2, label: '新加坡元 SGD' },
  MYR: { code: 'MYR', symbol: 'RM', decimals: 2, label: '馬幣 MYR' },
  VND: { code: 'VND', symbol: '₫', decimals: 0, label: '越南盾 VND' },
  IDR: { code: 'IDR', symbol: 'Rp', decimals: 0, label: '印尼盾 IDR' },
  PHP: { code: 'PHP', symbol: '₱', decimals: 0, label: '披索 PHP' },
  AUD: { code: 'AUD', symbol: 'A$', decimals: 2, label: '澳元 AUD' },
  NZD: { code: 'NZD', symbol: 'NZ$', decimals: 2, label: '紐元 NZD' },
  CAD: { code: 'CAD', symbol: 'C$', decimals: 2, label: '加元 CAD' },
  CHF: { code: 'CHF', symbol: 'CHF ', decimals: 2, label: '瑞郎 CHF' },
  AED: { code: 'AED', symbol: 'AED ', decimals: 2, label: '迪拉姆 AED' },
  TRY: { code: 'TRY', symbol: '₺', decimals: 2, label: '里拉 TRY' },
  ISK: { code: 'ISK', symbol: 'kr ', decimals: 0, label: '冰島克朗 ISK' },
};

export const CURRENCY_CODES: string[] = Object.keys(CURRENCY_META);
export const PRIMARY_CURRENCY_CODES: string[] = ['HKD', 'JPY', 'TWD', 'CNY', 'KRW', 'USD', 'EUR', 'GBP'];

export const DEFAULT_FX_FROM_HKD: FxRatesMap = {
  HKD: 1,
  JPY: 19.65,
  TWD: 4.18,
  CNY: 0.93,
  KRW: 179.5,
  USD: 0.1285,
  EUR: 0.119,
  GBP: 0.101,
  MOP: 1.03,
  THB: 4.42,
  SGD: 0.172,
  MYR: 0.57,
  VND: 3250,
  IDR: 2050,
  PHP: 7.45,
  AUD: 0.198,
  NZD: 0.218,
  CAD: 0.179,
  CHF: 0.113,
  AED: 0.472,
  TRY: 4.55,
  ISK: 17.8,
};

export function getEffectiveRates(
  ratesFromHkd?: FxRatesMap | null,
  customJpyPerHkd: number | string | null | undefined = null,
): FxRatesMap {
  const merged: FxRatesMap = { ...DEFAULT_FX_FROM_HKD, ...(ratesFromHkd || {}), HKD: 1 };
  const parsedCustom = Number(customJpyPerHkd);
  if (Number.isFinite(parsedCustom) && parsedCustom > 0) {
    merged.JPY = parsedCustom;
  }
  return merged;
}

export function convertCurrency(
  amount: number | string | null | undefined,
  fromCode: string,
  toCode: string,
  ratesFromHkd?: FxRatesMap | null,
): number {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  if (fromCode === toCode) return num;
  const rates: FxRatesMap = { ...DEFAULT_FX_FROM_HKD, ...(ratesFromHkd || {}), HKD: 1 };
  const fromRate = rates[fromCode] || 1;
  const toRate = rates[toCode] || 1;
  const hkd = fromCode === 'HKD' ? num : num / fromRate;
  return toCode === 'HKD' ? hkd : hkd * toRate;
}

export function formatMoney(
  amount: number | string | null | undefined,
  currency = 'HKD',
): string {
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
}: TaxFreeJapanParams = {}): TaxFreeJapanResult {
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
