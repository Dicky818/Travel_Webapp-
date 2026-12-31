import type { ExpenseRecord } from '../types/travel';
import { convertCurrency, type FxRatesMap } from './currency';

export type ExpenseCategoryKey = 'food' | 'transport' | 'hotel' | 'shopping' | 'ticket' | 'misc';

export interface ExpenseCategoryMeta {
  key: ExpenseCategoryKey;
  color: string;
}

export type PaymentMethod = 'card' | 'cash' | 'ic' | 'epay';

export interface ExpenseSummary {
  totalHkd: number;
  perPersonHkd: number;
  byCategory: Record<string, number>;
  byDay: Record<number, number>;
}

export interface MemberBalance {
  member: string;
  paidHkd: number;
  owedHkd: number;
  netHkd: number;
}

export interface SettlementTransfer {
  from: string;
  to: string;
  amountHkd: number;
  amountJpy: number;
}

export interface SettlementResult {
  balances: MemberBalance[];
  transfers: SettlementTransfer[];
}

export const EXPENSE_CATEGORIES: ExpenseCategoryMeta[] = [
  { key: 'food', color: '#ea580c' },
  { key: 'transport', color: '#0b5cab' },
  { key: 'hotel', color: '#7c3aed' },
  { key: 'shopping', color: '#db2777' },
  { key: 'ticket', color: '#0d9468' },
  { key: 'misc', color: '#64748b' },
];

export const PAYMENT_METHODS: PaymentMethod[] = ['card', 'cash', 'ic', 'epay'];

export function computeExpenseHkd(
  expense: ExpenseRecord | null | undefined,
  ratesFromHkd?: FxRatesMap | null,
): number {
  if (!expense) return 0;
  const lockedBase = Number(expense.baseAmountHkd);
  if (Number.isFinite(lockedBase) && lockedBase > 0) {
    return lockedBase;
  }
  const amt = Number(expense.amount) || 0;
  const curr = expense.currency || 'JPY';
  if (curr === 'HKD') return amt;
  const customRate = Number(expense.customRate);
  if (Number.isFinite(customRate) && customRate > 0) {
    return amt / customRate;
  }
  return convertCurrency(amt, curr, 'HKD', ratesFromHkd);
}

export function computeExpenseSummary(
  expenses: ExpenseRecord[] = [],
  members: string[] = [],
  ratesFromHkd: FxRatesMap = {},
): ExpenseSummary {
  const byCategory: Record<string, number> = {};
  for (const cat of EXPENSE_CATEGORIES) byCategory[cat.key] = 0;
  const byDay: Record<number, number> = {};
  let totalHkd = 0;

  for (const exp of expenses) {
    const hkd = computeExpenseHkd(exp, ratesFromHkd);
    totalHkd += hkd;
    const catKey = byCategory[exp.category] !== undefined ? exp.category : 'misc';
    byCategory[catKey] += hkd;
    const dayKey = Number(exp.day) || 1;
    byDay[dayKey] = (byDay[dayKey] || 0) + hkd;
  }

  const memberCount = Math.max(1, members.length);
  return {
    totalHkd,
    perPersonHkd: totalHkd / memberCount,
    byCategory,
    byDay,
  };
}

export function computeSettlements(
  expenses: ExpenseRecord[] = [],
  members: string[] = [],
  ratesFromHkd: FxRatesMap = {},
): SettlementResult {
  const roster = members.length ? members : ['Me'];
  const ledger: Record<string, MemberBalance> = {};
  for (const m of roster) {
    ledger[m] = { member: m, paidHkd: 0, owedHkd: 0, netHkd: 0 };
  }

  for (const exp of expenses) {
    if (exp.isSettled) continue;
    const hkd = computeExpenseHkd(exp, ratesFromHkd);
    const payer = ledger[exp.payer] ? exp.payer : roster[0];
    ledger[payer].paidHkd += hkd;

    const splitList =
      Array.isArray(exp.splitAmong) && exp.splitAmong.length
        ? exp.splitAmong.filter((m) => Boolean(ledger[m]))
        : roster;
    const targetList = splitList.length ? splitList : roster;
    const splitMode = exp.splitMode || 'equal';
    const splitShares = exp.splitShares;
    const splitExact = exp.splitExact;

    if (splitMode === 'shares' && splitShares && typeof splitShares === 'object') {
      const weights = targetList.map((m) => Math.max(0, Number(splitShares[m]) || 0));
      const totalWeight = weights.reduce((acc, w) => acc + w, 0);
      if (totalWeight > 0) {
        targetList.forEach((m, idx) => {
          ledger[m].owedHkd += hkd * (weights[idx] / totalWeight);
        });
      } else {
        const share = hkd / targetList.length;
        for (const m of targetList) ledger[m].owedHkd += share;
      }
    } else if (splitMode === 'exact' && splitExact && typeof splitExact === 'object') {
      const amounts = targetList.map((m) => Math.max(0, Number(splitExact[m]) || 0));
      const sumExact = amounts.reduce((acc, v) => acc + v, 0);
      if (sumExact > 0) {
        targetList.forEach((m, idx) => {
          ledger[m].owedHkd += hkd * (amounts[idx] / sumExact);
        });
      } else {
        const share = hkd / targetList.length;
        for (const m of targetList) ledger[m].owedHkd += share;
      }
    } else {
      const share = hkd / targetList.length;
      for (const m of targetList) {
        ledger[m].owedHkd += share;
      }
    }
  }

  const balances: MemberBalance[] = Object.values(ledger).map((item) => ({
    ...item,
    netHkd: Number((item.paidHkd - item.owedHkd).toFixed(2)),
  }));

  const debtors = balances
    .filter((b) => b.netHkd < -0.5)
    .map((b) => ({ member: b.member, amt: -b.netHkd }))
    .sort((a, b) => b.amt - a.amt);

  const creditors = balances
    .filter((b) => b.netHkd > 0.5)
    .map((b) => ({ member: b.member, amt: b.netHkd }))
    .sort((a, b) => b.amt - a.amt);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const pay = Math.min(d.amt, c.amt);
    if (pay >= 0.5) {
      transfers.push({
        from: d.member,
        to: c.member,
        amountHkd: Number(pay.toFixed(2)),
        amountJpy: Math.round(convertCurrency(pay, 'HKD', 'JPY', ratesFromHkd)),
      });
    }
    d.amt -= pay;
    c.amt -= pay;
    if (d.amt < 0.5) i += 1;
    if (c.amt < 0.5) j += 1;
  }

  return { balances, transfers };
}
