import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FX_FROM_HKD,
  computeTaxFreeJapan,
  convertCurrency,
  getEffectiveRates,
} from '../utils/currency';
import { computeExpenseSummary, computeSettlements } from '../utils/expenses';

describe('currency conversion & Japan tax-free calculator', () => {
  it('converts across HKD and foreign currencies with custom JPY override', () => {
    const rates = getEffectiveRates(DEFAULT_FX_FROM_HKD, '20');
    expect(rates.JPY).toBe(20);
    expect(convertCurrency(2000, 'JPY', 'HKD', rates)).toBeCloseTo(100, 4);
    expect(convertCurrency(100, 'HKD', 'JPY', rates)).toBeCloseTo(2000, 4);
  });

  it('computes Japan tax-free eligibility at 5,500 JPY tax-included threshold', () => {
    const eligible = computeTaxFreeJapan({
      priceJpy: 11000,
      isTaxIncluded: true,
      couponPct: 5,
      cardFeePct: 1.95,
      jpyPerHkd: 20,
    });
    expect(eligible.eligible).toBe(true);
    expect(eligible.netJpy).toBeLessThan(11000);
    expect(eligible.savedJpy).toBeGreaterThan(0);

    const ineligible = computeTaxFreeJapan({
      priceJpy: 3000,
      isTaxIncluded: true,
      couponPct: 0,
      cardFeePct: 0,
      jpyPerHkd: 20,
    });
    expect(ineligible.eligible).toBe(false);
  });
});

describe('multi-currency expense summary & settlements', () => {
  it('computes category/day totals and minimal transfers for equal, shares, and exact splits', () => {
    const rates = { ...DEFAULT_FX_FROM_HKD, JPY: 20 };
    const members = ['Alice', 'Bob', 'Cara'];
    const expenses = [
      {
        id: 'e1',
        desc: 'Ramen',
        amount: 6000,
        currency: 'JPY',
        category: 'food',
        day: 1,
        payer: 'Alice',
        splitAmong: ['Alice', 'Bob', 'Cara'],
        splitMode: 'equal',
      },
      {
        id: 'e2',
        desc: 'Shinkansen',
        amount: 300,
        currency: 'HKD',
        category: 'transport',
        day: 2,
        payer: 'Bob',
        splitAmong: ['Alice', 'Bob'],
        splitMode: 'shares',
        splitShares: { Alice: 2, Bob: 1 },
      },
    ];

    const summary = computeExpenseSummary(expenses, members, rates);
    expect(summary.totalHkd).toBeCloseTo(600, 2);
    expect(summary.perPersonHkd).toBeCloseTo(200, 2);
    expect(summary.byCategory.food).toBeCloseTo(300, 2);
    expect(summary.byCategory.transport).toBeCloseTo(300, 2);

    const settlements = computeSettlements(expenses, members, rates);
    // Alice paid 300, owes 100 + 200 = 300 => net 0
    // Bob paid 300, owes 100 + 100 = 200 => net +100
    // Cara paid 0, owes 100 => net -100
    expect(settlements.transfers.length).toBe(1);
    expect(settlements.transfers[0].from).toBe('Cara');
    expect(settlements.transfers[0].to).toBe('Bob');
    expect(settlements.transfers[0].amountHkd).toBeCloseTo(100, 1);
  });
});
