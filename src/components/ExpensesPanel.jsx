import { useEffect, useMemo, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Copy, Download, Plus, Trash2, Users, Wallet } from 'lucide-react';
import { CURRENCY_CODES, formatMoney } from '../utils/currency';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  computeExpenseHkd,
  computeSettlements,
} from '../utils/expenses';
import { t } from '../utils/i18n';

import { getDefaultCurrencyForCountry } from '../utils/tripImporter';

ChartJS.register(ArcElement, BarElement, CategoryScale, Legend, LinearScale, Tooltip);

export default function ExpensesPanel({
  lang,
  trip,
  expenseSummary,
  ratesFromHkd,
  prefillExpense,
  onClearPrefill,
  onAddExpense,
  onDeleteExpense,
  onToggleSettled,
  onNotify,
}) {
  const [subTab, setSubTab] = useState('list');
  const [filterCat, setFilterCat] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const members = trip?.members?.length ? trip.members : ['Me'];
  const days = trip?.days || [];
  const defaultLocalCurrency =
    trip?.defaultCurrency || getDefaultCurrencyForCountry(trip?.country || 'JP');

  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(defaultLocalCurrency);
  const [category, setCategory] = useState('food');
  const [day, setDay] = useState(1);
  const [payer, setPayer] = useState(members[0]);
  const [splitAmong, setSplitAmong] = useState(members);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [taxFree, setTaxFree] = useState(false);
  const [customRate, setCustomRate] = useState('');

  useEffect(() => {
    setCurrency(defaultLocalCurrency);
    setPayer((prev) => (members.includes(prev) ? prev : members[0]));
    setSplitAmong((prev) => {
      const valid = prev.filter((m) => members.includes(m));
      return valid.length ? valid : members;
    });
  }, [trip?.id, defaultLocalCurrency]);

  useEffect(() => {
    if (!prefillExpense) return;
    setDesc(prefillExpense.desc || '');
    setAmount(prefillExpense.amount ? String(prefillExpense.amount) : '');
    setCurrency(prefillExpense.currency || defaultLocalCurrency);
    setDay(prefillExpense.day || 1);
    setShowAddForm(true);
    setSubTab('list');
    onClearPrefill?.();
  }, [prefillExpense, defaultLocalCurrency]);

  const expenses = trip?.expenses || [];
  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((ex) => filterCat === 'all' || ex.category === filterCat)
      .slice()
      .reverse();
  }, [expenses, filterCat]);

  const settlement = useMemo(
    () => computeSettlements(expenses, members, ratesFromHkd),
    [expenses, members, ratesFromHkd],
  );

  const budgetHkd = Number(trip?.budgetHkd) || 1;
  const spentHkd = expenseSummary?.totalHkd || 0;
  const remainingHkd = budgetHkd - spentHkd;
  const budgetPct = Math.min(100, Math.round((spentHkd / budgetHkd) * 100));

  const handleToggleSplitMember = (member) => {
    setSplitAmong((prev) => {
      if (prev.includes(member)) {
        return prev.length > 1 ? prev.filter((m) => m !== member) : prev;
      }
      return [...prev, member];
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!desc.trim() || !Number.isFinite(num) || num <= 0) return;
    onAddExpense({
      id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      desc: desc.trim(),
      amount: num,
      currency,
      category,
      day: Number(day) || 1,
      payer,
      splitAmong: splitAmong.length ? splitAmong : members,
      paymentMethod,
      taxFree,
      customRate: Number(customRate) > 0 ? Number(customRate) : null,
      createdAt: new Date().toISOString(),
    });
    setDesc('');
    setAmount('');
    setCustomRate('');
    setTaxFree(false);
    setShowAddForm(false);
  };

  const handleExportCsv = () => {
    const header = ['Day', 'Description', 'Category', 'Amount', 'Currency', 'HKD_Equivalent', 'Payer', 'SplitAmong', 'Method', 'TaxFree'];
    const rows = expenses.map((ex) => [
      ex.day,
      `"${String(ex.desc || '').replace(/"/g, '""')}"`,
      ex.category,
      ex.amount,
      ex.currency,
      computeExpenseHkd(ex, ratesFromHkd).toFixed(2),
      `"${ex.payer}"`,
      `"${(ex.splitAmong || []).join(';')}"`,
      ex.paymentMethod,
      ex.taxFree ? 'Yes' : 'No',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jp-travel-expenses-${trip?.id || 'trip'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySettlement = async () => {
    const lines = settlement.transfers.map(
      (tr) => `${tr.from} -> ${tr.to}: ${formatMoney(tr.amountHkd, 'HKD')} (≈ ¥${tr.amountJpy.toLocaleString()})`,
    );
    const text = lines.length ? lines.join('\n') : t(lang, 'expenses.settlementBalanced');
    try {
      await navigator.clipboard.writeText(text);
      onNotify?.(t(lang, 'expenses.copied'));
    } catch {
      onNotify?.(text);
    }
  };

  const catChartData = {
    labels: EXPENSE_CATEGORIES.map((c) => t(lang, `expenses.cat.${c.key}`)),
    datasets: [
      {
        data: EXPENSE_CATEGORIES.map((c) =>
          Number((expenseSummary?.byCategory?.[c.key] || 0).toFixed(2)),
        ),
        backgroundColor: EXPENSE_CATEGORIES.map((c) => c.color),
        borderWidth: 1,
      },
    ],
  };

  const dayLabels = days.map((_, idx) => `Day ${idx + 1}`);
  const dayChartData = {
    labels: dayLabels,
    datasets: [
      {
        label: 'HKD',
        data: days.map((_, idx) => Number((expenseSummary?.byDay?.[idx + 1] || 0).toFixed(2))),
        backgroundColor: '#0b5cab',
        borderRadius: 6,
      },
    ],
  };

  return (
    <div className="pane-scroll">
      {/* KPI Header Card */}
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">{t(lang, 'expenses.title')}</h2>
            <p className="panel-subtitle num">
              1 HKD ≈ {(ratesFromHkd?.JPY || 19.65).toFixed(2)} JPY
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={handleExportCsv}>
              <Download size={13} />
              <span>{t(lang, 'expenses.exportCsv')}</span>
            </button>
            <button
              type="button"
              id="toggle-add-expense-btn"
              className="btn btn-sm btn-primary"
              onClick={() => setShowAddForm((v) => !v)}
            >
              <Plus size={13} />
              <span>{t(lang, 'expenses.addBtn')}</span>
            </button>
          </div>
        </div>

        <div className="grid-3" style={{ marginBottom: 10 }}>
          <div className="stat-box">
            <div className="stat-label">{t(lang, 'expenses.totalSpent')}</div>
            <div className="stat-val num">{formatMoney(spentHkd, 'HKD')}</div>
            <div className="num" style={{ fontSize: 11, color: '#64748b' }}>
              ≈ ¥{Math.round(spentHkd * (ratesFromHkd?.JPY || 19.65)).toLocaleString()}
            </div>
          </div>

          <div className="stat-box">
            <div className="stat-label">
              {remainingHkd >= 0 ? t(lang, 'expenses.remaining') : t(lang, 'expenses.overBudget')}
            </div>
            <div
              className="stat-val num"
              style={{ color: remainingHkd >= 0 ? '#0d9468' : '#b91c1c' }}
            >
              {formatMoney(Math.abs(remainingHkd), 'HKD')}
            </div>
            <div className="num" style={{ fontSize: 11, color: '#64748b' }}>
              / {formatMoney(budgetHkd, 'HKD')}
            </div>
          </div>

          <div className="stat-box">
            <div className="stat-label">{t(lang, 'expenses.perPerson')}</div>
            <div className="stat-val num">{formatMoney(expenseSummary?.perPersonHkd || 0, 'HKD')}</div>
            <div className="num" style={{ fontSize: 11, color: '#64748b' }}>
              {members.length} pax
            </div>
          </div>
        </div>

        <div className="progress-track">
          <div
            className={`progress-fill ${remainingHkd < 0 ? 'danger' : budgetPct > 80 ? 'warn' : 'good'}`}
            style={{ width: `${budgetPct}%` }}
          />
        </div>

        <div className="pill-row" style={{ marginTop: 10 }}>
          <button
            type="button"
            className={`pill-btn ${subTab === 'list' ? 'active' : ''}`}
            onClick={() => setSubTab('list')}
          >
            <Wallet size={12} />
            <span>{t(lang, 'expenses.tabList')}</span>
          </button>
          <button
            type="button"
            id="expenses-tab-split"
            className={`pill-btn ${subTab === 'split' ? 'active' : ''}`}
            onClick={() => setSubTab('split')}
          >
            <Users size={12} />
            <span>{t(lang, 'expenses.tabSplit')}</span>
          </button>
          <button
            type="button"
            id="expenses-tab-analytics"
            className={`pill-btn ${subTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setSubTab('analytics')}
          >
            <span>{t(lang, 'expenses.tabAnalytics')}</span>
          </button>
        </div>
      </div>

      {/* Add Expense Form */}
      {showAddForm && (
        <form onSubmit={handleSubmit} className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div>
            <label className="form-label">{t(lang, 'expenses.desc')}</label>
            <input
              id="expense-desc-input"
              className="input"
              required
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={t(lang, 'expenses.descPlaceholder')}
            />
          </div>

          <div className="grid-3">
            <div>
              <label className="form-label">{t(lang, 'expenses.amount')}</label>
              <input
                id="expense-amount-input"
                type="number"
                step="0.01"
                min="0.01"
                required
                className="input num"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">{t(lang, 'expenses.currency')}</label>
              <select className="select" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCY_CODES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">{t(lang, 'expenses.category')}</label>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {t(lang, `expenses.cat.${c.key}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid-3">
            <div>
              <label className="form-label">{t(lang, 'expenses.day')}</label>
              <select className="select" value={day} onChange={(e) => setDay(Number(e.target.value))}>
                {days.map((d, idx) => (
                  <option key={d.id} value={idx + 1}>
                    Day {idx + 1}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">{t(lang, 'expenses.payer')}</label>
              <select className="select" value={payer} onChange={(e) => setPayer(e.target.value)}>
                {members.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">{t(lang, 'expenses.paymentMethod')}</label>
              <select className="select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {t(lang, `expenses.pay.${pm}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="form-label">{t(lang, 'expenses.splitAmong')}</label>
            <div className="pill-row">
              {members.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`pill-btn ${splitAmong.includes(m) ? 'active' : ''}`}
                  onClick={() => handleToggleSplitMember(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid-2" style={{ alignItems: 'center' }}>
            <div>
              <label className="form-label">{t(lang, 'expenses.customRateLabel')}</label>
              <input
                type="number"
                step="0.01"
                className="input num"
                value={customRate}
                onChange={(e) => setCustomRate(e.target.value)}
                placeholder={t(lang, 'expenses.customRateHint', {
                  rate: (ratesFromHkd?.JPY || 19.65).toFixed(2),
                })}
              />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, marginTop: 14, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={taxFree}
                onChange={(e) => setTaxFree(e.target.checked)}
              />
              <span>{t(lang, 'expenses.taxFree')}</span>
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={() => setShowAddForm(false)}>
              {t(lang, 'common.cancel')}
            </button>
            <button type="submit" id="save-expense-btn" className="btn btn-sm btn-primary">
              {t(lang, 'common.save')}
            </button>
          </div>
        </form>
      )}

      {/* Sub-tab Content */}
      {subTab === 'list' && (
        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="pill-row">
            <button
              type="button"
              className={`pill-btn ${filterCat === 'all' ? 'active' : ''}`}
              onClick={() => setFilterCat('all')}
            >
              {t(lang, 'common.all')}
            </button>
            {EXPENSE_CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                className={`pill-btn ${filterCat === c.key ? 'active' : ''}`}
                onClick={() => setFilterCat(c.key)}
              >
                {t(lang, `expenses.cat.${c.key}`)}
              </button>
            ))}
          </div>

          {filteredExpenses.length === 0 ? (
            <p style={{ margin: '8px 0', fontSize: 12.5, color: '#64748b' }}>
              {t(lang, 'expenses.noExpenses')}
            </p>
          ) : (
            filteredExpenses.map((ex) => {
              const hkd = computeExpenseHkd(ex, ratesFromHkd);
              return (
                <div
                  key={ex.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    border: '1px solid #e2e8f0',
                    borderRadius: 8,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700 }}>{ex.desc}</div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 3, fontSize: 11 }}>
                      <span className="tag tag-blue num">Day {ex.day}</span>
                      <span className="tag">{t(lang, `expenses.cat.${ex.category}`)}</span>
                      {ex.subCategory && <span className="tag tag-purple">{ex.subCategory}</span>}
                      <span className="tag tag-green">{ex.payer}</span>
                      <span style={{ color: '#64748b' }}>
                        ÷ {(ex.splitAmong || members).join(', ')}
                      </span>
                      {ex.taxFree && <span className="tag tag-amber">Tax-Free</span>}
                      {onToggleSettled && (
                        <button
                          type="button"
                          className={`btn btn-xs ${ex.isSettled ? 'btn-live' : ''}`}
                          style={{ padding: '1px 6px', fontSize: 10 }}
                          onClick={() => onToggleSettled(ex.id)}
                        >
                          {ex.isSettled ? t(lang, 'expenses.settled') : t(lang, 'expenses.unsettled')}
                        </button>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <div style={{ textAlign: 'right' }}>
                      <div className="num" style={{ fontSize: 13, fontWeight: 800 }}>
                        {formatMoney(hkd, 'HKD')}
                      </div>
                      {ex.currency !== 'HKD' && (
                        <div className="num" style={{ fontSize: 11, color: '#64748b' }}>
                          {formatMoney(ex.amount, ex.currency)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-xs btn-danger"
                      onClick={() => onDeleteExpense(ex.id)}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {subTab === 'split' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="panel-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13 }}>{t(lang, 'expenses.settlementTitle')}</strong>
              <button type="button" className="btn btn-xs" onClick={handleCopySettlement}>
                <Copy size={11} />
                <span>{t(lang, 'expenses.copySettlement')}</span>
              </button>
            </div>

            {settlement.transfers.length === 0 ? (
              <div style={{ fontSize: 12.5, color: '#0d9468', fontWeight: 600 }}>
                {t(lang, 'expenses.settlementBalanced')}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {settlement.transfers.map((tr, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 10px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                      fontSize: 12.5,
                    }}
                  >
                    <div>
                      <strong>{tr.from}</strong>{' '}
                      <span style={{ color: '#64748b' }}>{t(lang, 'expenses.paysTo')}</span>{' '}
                      <strong style={{ color: '#0b5cab' }}>{tr.to}</strong>
                    </div>
                    <div className="num" style={{ textAlign: 'right' }}>
                      <strong>{formatMoney(tr.amountHkd, 'HKD')}</strong>
                      <div style={{ fontSize: 10.5, color: '#64748b' }}>
                        ≈ ¥{tr.amountJpy.toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="panel-card">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {settlement.balances.map((b) => (
                <div
                  key={b.member}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr auto auto auto',
                    gap: 10,
                    alignItems: 'center',
                    fontSize: 12,
                    padding: '6px 0',
                    borderBottom: '1px solid #f1f5f9',
                  }}
                >
                  <strong>{b.member}</strong>
                  <span className="num" style={{ color: '#64748b' }}>
                    {t(lang, 'expenses.paid')}: {formatMoney(b.paidHkd, 'HKD')}
                  </span>
                  <span className="num" style={{ color: '#64748b' }}>
                    {t(lang, 'expenses.owed')}: {formatMoney(b.owedHkd, 'HKD')}
                  </span>
                  <span
                    className={`tag num ${b.netHkd >= 0 ? 'tag-green' : 'tag-red'}`}
                  >
                    {b.netHkd >= 0 ? '+' : ''}
                    {formatMoney(b.netHkd, 'HKD')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="panel-card">
            <strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
              {t(lang, 'expenses.chartCat')}
            </strong>
            <div className="chart-box">
              <Doughnut
                data={catChartData}
                options={{ maintainAspectRatio: false, plugins: { legend: { position: 'right' } } }}
              />
            </div>
          </div>
          <div className="panel-card">
            <strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
              {t(lang, 'expenses.chartDay')}
            </strong>
            <div className="chart-box">
              <Bar
                data={dayChartData}
                options={{ maintainAspectRatio: false, plugins: { legend: { display: false } } }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
