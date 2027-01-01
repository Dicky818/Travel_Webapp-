import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Copy, Download, Plus, Receipt, ScanLine, Trash2, Users, Wallet, X } from 'lucide-react';
import type { ReceiptOcrProgress } from '../services/receiptOcr';
import type { ExpenseRecord, LangCode, Trip } from '../types/travel';
import { CURRENCY_CODES, formatMoney, type FxRatesMap } from '../utils/currency';
import { deleteMediaBlob, getMediaBlob, saveMediaBlob } from '../utils/db';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  computeExpenseHkd,
  computeSettlements,
  type ExpenseCategoryKey,
  type ExpenseSummary,
  type PaymentMethod,
} from '../utils/expenses';
import { t } from '../utils/i18n';

import { getDefaultCurrencyForCountry } from '../utils/tripImporter';

ChartJS.register(ArcElement, BarElement, CategoryScale, Legend, LinearScale, Tooltip);

type ExpensesSubTab = 'list' | 'split' | 'analytics';
type ExpenseSplitMode = 'equal' | 'shares' | 'exact';

export interface PrefillExpense {
  desc?: string;
  amount?: number | string;
  currency?: string;
  day?: number;
}

export interface ExpensesPanelProps {
  lang: LangCode;
  trip: Trip | null | undefined;
  expenseSummary?: ExpenseSummary | null;
  ratesFromHkd?: FxRatesMap;
  prefillExpense?: PrefillExpense | null;
  onClearPrefill?: () => void;
  onAddExpense: (expense: ExpenseRecord) => void;
  onDeleteExpense: (expenseId: string) => void;
  onToggleSettled?: (expenseId: string) => void;
  onNotify?: (message: string) => void;
}

interface ReceiptPreviewState {
  desc: string;
  dataUrl: string;
}

function readIsDarkTheme(): boolean {
  return (
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'dark'
  );
}

function resolveCssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const val = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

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
}: ExpensesPanelProps) {
  const [subTab, setSubTab] = useState<ExpensesSubTab>('list');
  const [filterCat, setFilterCat] = useState<'all' | ExpenseCategoryKey>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const ocrFileRef = useRef<HTMLInputElement | null>(null);
  const [ocrProgress, setOcrProgress] = useState<ReceiptOcrProgress | null>(null); // { status, progress } | null
  const [pendingReceiptThumb, setPendingReceiptThumb] = useState<string | null>(null);
  const [saveReceiptThumb, setSaveReceiptThumb] = useState(true);
  const [receiptPreview, setReceiptPreview] = useState<ReceiptPreviewState | null>(null); // { desc, dataUrl } | null
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(readIsDarkTheme);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDarkTheme(root.getAttribute('data-theme') === 'dark');
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  const chartTheme = useMemo(
    () => ({
      textColor: resolveCssVar('--text-secondary', isDarkTheme ? '#cbd5e1' : '#334155'),
      gridColor: resolveCssVar('--border-light', isDarkTheme ? '#243248' : '#e2e8f0'),
      surfaceColor: resolveCssVar('--bg-surface', isDarkTheme ? '#111827' : '#ffffff'),
      tooltipBg: resolveCssVar('--toast-bg', isDarkTheme ? '#1e293b' : '#0f172a'),
      tooltipText: resolveCssVar('--toast-text', '#f8fafc'),
      tooltipBorder: resolveCssVar('--border-med', isDarkTheme ? '#334155' : '#cbd5e1'),
    }),
    [isDarkTheme],
  );

  const doughnutOptions: ChartOptions<'doughnut'> = useMemo(
    () => ({
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { color: chartTheme.textColor },
        },
        tooltip: {
          backgroundColor: chartTheme.tooltipBg,
          titleColor: chartTheme.tooltipText,
          bodyColor: chartTheme.tooltipText,
          borderColor: chartTheme.tooltipBorder,
          borderWidth: 1,
        },
      },
    }),
    [chartTheme],
  );

  const barOptions: ChartOptions<'bar'> = useMemo(
    () => ({
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: chartTheme.tooltipBg,
          titleColor: chartTheme.tooltipText,
          bodyColor: chartTheme.tooltipText,
          borderColor: chartTheme.tooltipBorder,
          borderWidth: 1,
        },
      },
      scales: {
        x: {
          ticks: { color: chartTheme.textColor },
          grid: { color: chartTheme.gridColor },
        },
        y: {
          ticks: { color: chartTheme.textColor },
          grid: { color: chartTheme.gridColor },
        },
      },
    }),
    [chartTheme],
  );

  const members = trip?.members?.length ? trip.members : ['Me'];
  const days = trip?.days || [];
  const defaultLocalCurrency =
    trip?.defaultCurrency || getDefaultCurrencyForCountry(trip?.country || 'JP');

  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(defaultLocalCurrency);
  const [category, setCategory] = useState<string>('food');
  const [day, setDay] = useState<number>(1);
  const [payer, setPayer] = useState<string>(members[0]);
  const [splitAmong, setSplitAmong] = useState<string[]>(members);
  const [splitMode, setSplitMode] = useState<ExpenseSplitMode>('equal'); // 'equal' | 'shares' | 'exact'
  const [splitShares, setSplitShares] = useState<Record<string, number | string>>({});
  const [splitExact, setSplitExact] = useState<Record<string, number | string>>({});
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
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

  const handleToggleSplitMember = (member: string) => {
    setSplitAmong((prev) => {
      if (prev.includes(member)) {
        return prev.length > 1 ? prev.filter((m) => m !== member) : prev;
      }
      return [...prev, member];
    });
  };

  const handleScanReceipt = async (file: File) => {
    if (!file) return;
    setOcrProgress({ status: 'loading', progress: 0.05 });
    setShowAddForm(true);
    setSubTab('list');
    try {
      const { scanReceiptImage } = await import('../services/receiptOcr');
      const result = await scanReceiptImage(file, {
        tripStartDate: trip?.startDate || '',
        daysCount: days.length || 1,
        defaultCurrency: defaultLocalCurrency,
        onProgress: (p) => setOcrProgress(p),
      });
      const parsed = result?.parsed;
      if (parsed?.merchant) setDesc(parsed.merchant);
      if (parsed?.amount != null && parsed.amount > 0) setAmount(String(parsed.amount));
      if (parsed?.currency) setCurrency(parsed.currency);
      if (parsed?.category) setCategory(parsed.category);
      if (parsed?.day) setDay(parsed.day);
      if (parsed?.taxFree) setTaxFree(true);
      if (result.thumbDataUrl) setPendingReceiptThumb(result.thumbDataUrl);
      onNotify?.(
        result.fromCache
          ? t(lang, 'expenses.ocrCachedToast')
          : t(lang, 'expenses.ocrDoneToast', {
              amount: parsed?.amount ? `${parsed.currency || defaultLocalCurrency} ${parsed.amount}` : '-',
            }),
      );
    } catch {
      onNotify?.(t(lang, 'expenses.ocrFailedToast'));
    } finally {
      setOcrProgress(null);
    }
  };

  const handleOpenReceipt = async (ex: ExpenseRecord) => {
    if (!ex?.receiptMediaId) return;
    const rec = await getMediaBlob(ex.receiptMediaId);
    if (rec?.dataUrl) {
      setReceiptPreview({ desc: ex.desc, dataUrl: rec.dataUrl });
    } else {
      onNotify?.(t(lang, 'expenses.ocrThumbMissing'));
    }
  };

  const handleDeleteWithMedia = async (ex: ExpenseRecord) => {
    if (ex?.receiptMediaId) {
      await deleteMediaBlob(ex.receiptMediaId);
    }
    onDeleteExpense(ex.id);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const num = Number(amount);
    if (!desc.trim() || !Number.isFinite(num) || num <= 0) return;

    const exId = `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let receiptMediaId: string | null = null;
    if (pendingReceiptThumb && saveReceiptThumb) {
      receiptMediaId = `receipt_${exId}`;
      await saveMediaBlob({
        id: receiptMediaId,
        tripId: trip?.id || '',
        kind: 'receipt',
        dataUrl: pendingReceiptThumb,
        mimeType: 'image/jpeg',
        name: desc.trim(),
      });
    }

    const activeSplitMembers = splitAmong.length ? splitAmong : members;
    const cleanShares: Record<string, number> = {};
    const cleanExact: Record<string, number> = {};
    if (splitMode === 'shares') {
      for (const m of activeSplitMembers) {
        cleanShares[m] = Math.max(0, Number(splitShares[m] ?? 1) || 0);
      }
    } else if (splitMode === 'exact') {
      for (const m of activeSplitMembers) {
        cleanExact[m] = Math.max(0, Number(splitExact[m] ?? 0) || 0);
      }
    }

    onAddExpense({
      id: exId,
      desc: desc.trim(),
      amount: num,
      currency,
      category,
      day: Number(day) || 1,
      payer,
      splitAmong: activeSplitMembers,
      splitMode,
      ...(splitMode === 'shares' ? { splitShares: cleanShares } : {}),
      ...(splitMode === 'exact' ? { splitExact: cleanExact } : {}),
      paymentMethod,
      taxFree,
      customRate: Number(customRate) > 0 ? Number(customRate) : undefined,
      ...(receiptMediaId ? { receiptMediaId } : {}),
      createdAt: new Date().toISOString(),
    });
    setDesc('');
    setAmount('');
    setCustomRate('');
    setTaxFree(false);
    setSplitMode('equal');
    setSplitShares({});
    setSplitExact({});
    setPendingReceiptThumb(null);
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

  const catChartData: ChartData<'doughnut'> = {
    labels: EXPENSE_CATEGORIES.map((c) => t(lang, `expenses.cat.${c.key}`)),
    datasets: [
      {
        data: EXPENSE_CATEGORIES.map((c) =>
          Number((expenseSummary?.byCategory?.[c.key] || 0).toFixed(2)),
        ),
        backgroundColor: EXPENSE_CATEGORIES.map((c) => c.color),
        borderColor: chartTheme.surfaceColor,
        borderWidth: 1,
      },
    ],
  };

  const dayLabels = days.map((_, idx) => `Day ${idx + 1}`);
  const dayChartData: ChartData<'bar'> = {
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
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              id="scan-receipt-btn"
              className="btn btn-sm"
              style={{ borderColor: 'var(--accent-text)', color: 'var(--accent-text)', fontWeight: 700 }}
              disabled={Boolean(ocrProgress)}
              onClick={() => ocrFileRef.current?.click()}
            >
              <ScanLine size={13} />
              <span>{ocrProgress ? t(lang, 'expenses.ocrScanning') : t(lang, 'expenses.ocrBtn')}</span>
            </button>
            <input
              ref={ocrFileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleScanReceipt(file);
                e.target.value = '';
              }}
            />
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
            <div className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              ≈ ¥{Math.round(spentHkd * (ratesFromHkd?.JPY || 19.65)).toLocaleString()}
            </div>
          </div>

          <div className="stat-box">
            <div className="stat-label">
              {remainingHkd >= 0 ? t(lang, 'expenses.remaining') : t(lang, 'expenses.overBudget')}
            </div>
            <div
              className="stat-val num"
              style={{ color: remainingHkd >= 0 ? 'var(--live-green)' : 'var(--danger-red)' }}
            >
              {formatMoney(Math.abs(remainingHkd), 'HKD')}
            </div>
            <div className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              / {formatMoney(budgetHkd, 'HKD')}
            </div>
          </div>

          <div className="stat-box">
            <div className="stat-label">{t(lang, 'expenses.perPerson')}</div>
            <div className="stat-val num">{formatMoney(expenseSummary?.perPersonHkd || 0, 'HKD')}</div>
            <div className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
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
          {ocrProgress && (
            <div style={{ background: 'var(--info-bg)', border: '1px solid var(--info-border)', borderRadius: 8, padding: '8px 10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--info-text)', fontWeight: 700, marginBottom: 4 }}>
                <span>{t(lang, 'expenses.ocrProgressLabel', { status: ocrProgress.status })}</span>
                <span className="num">{Math.round((ocrProgress.progress || 0) * 100)}%</span>
              </div>
              <div className="progress-track" style={{ height: 6 }}>
                <div
                  className="progress-fill good"
                  style={{ width: `${Math.max(5, Math.round((ocrProgress.progress || 0) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {pendingReceiptThumb && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 8 }}>
              <img
                src={pendingReceiptThumb}
                alt="Receipt preview"
                style={{ width: 44, height: 56, objectFit: 'cover', borderRadius: 4, border: '1px solid var(--border-med)', flexShrink: 0 }}
              />
              <div style={{ flex: 1, fontSize: 11.5 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={saveReceiptThumb}
                    onChange={(e) => setSaveReceiptThumb(e.target.checked)}
                  />
                  <span>{t(lang, 'expenses.ocrSaveThumb')}</span>
                </label>
              </div>
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => setPendingReceiptThumb(null)}
              >
                <X size={12} />
              </button>
            </div>
          )}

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
              <select
                className="select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {t(lang, `expenses.pay.${pm}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <label className="form-label" style={{ marginBottom: 0 }}>{t(lang, 'expenses.splitAmong')}</label>
              <select
                id="expense-split-mode-select"
                className="select"
                style={{ width: 'auto', minHeight: 30, padding: '2px 8px', fontSize: 12 }}
                value={splitMode}
                onChange={(e) => setSplitMode(e.target.value as ExpenseSplitMode)}
              >
                <option value="equal">{t(lang, 'expenses.splitModeEqual')}</option>
                <option value="shares">{t(lang, 'expenses.splitModeShares')}</option>
                <option value="exact">{t(lang, 'expenses.splitModeExact')}</option>
              </select>
            </div>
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

            {splitMode === 'shares' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 6, marginTop: 8 }}>
                {splitAmong.map((m) => (
                  <div key={m} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="input num"
                      style={{ width: 64, fontSize: 16, padding: '4px 6px' }}
                      value={splitShares[m] ?? 1}
                      onChange={(e) => setSplitShares((prev) => ({ ...prev, [m]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
            )}

            {splitMode === 'exact' && (() => {
              const targetAmt = Number(amount) || 0;
              const sumExact = splitAmong.reduce((acc, m) => acc + (Number(splitExact[m]) || 0), 0);
              const diff = Number((targetAmt - sumExact).toFixed(2));
              return (
                <div style={{ marginTop: 8 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 6 }}>
                    {splitAmong.map((m) => (
                      <div key={m} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m}</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="input num"
                          style={{ width: 82, fontSize: 16, padding: '4px 6px' }}
                          value={splitExact[m] ?? ''}
                          placeholder="0"
                          onChange={(e) => setSplitExact((prev) => ({ ...prev, [m]: e.target.value }))}
                        />
                      </div>
                    ))}
                  </div>
                  <div
                    className="num"
                    style={{
                      fontSize: 11,
                      marginTop: 5,
                      color: Math.abs(diff) < 0.01 ? 'var(--live-green-text)' : 'var(--warn-amber-text)',
                      fontWeight: 700,
                    }}
                  >
                    {t(lang, 'expenses.splitExactStatus', {
                      sum: sumExact.toFixed(2),
                      total: targetAmt.toFixed(2),
                      currency,
                      diff: diff.toFixed(2),
                    })}
                  </div>
                </div>
              );
            })()}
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
            <p style={{ margin: '8px 0', fontSize: 12.5, color: 'var(--text-muted)' }}>
              {t(lang, 'expenses.noExpenses')}
            </p>
          ) : (
            filteredExpenses.map((ex) => {
              const hkd = computeExpenseHkd(ex, ratesFromHkd);
              const subCategory = typeof ex.subCategory === 'string' ? ex.subCategory : '';
              const isSettled = Boolean(ex.isSettled);
              return (
                <div
                  key={ex.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    border: '1px solid var(--border-light)',
                    borderRadius: 8,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700 }}>{ex.desc}</div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 3, fontSize: 11 }}>
                      <span className="tag tag-blue num">Day {ex.day}</span>
                      <span className="tag">{t(lang, `expenses.cat.${ex.category}`)}</span>
                      {subCategory && <span className="tag tag-purple">{subCategory}</span>}
                      <span className="tag tag-green">{ex.payer}</span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        ÷ {(ex.splitAmong || members).join(', ')}
                        {ex.splitMode && ex.splitMode !== 'equal' ? ` (${ex.splitMode})` : ''}
                      </span>
                      {ex.taxFree && <span className="tag tag-amber">Tax-Free</span>}
                      {ex.receiptMediaId && (
                        <button
                          type="button"
                          className="btn btn-xs"
                          style={{ padding: '1px 6px', fontSize: 10 }}
                          title={t(lang, 'expenses.ocrViewThumb')}
                          onClick={() => handleOpenReceipt(ex)}
                        >
                          <Receipt size={10} />
                          <span>{t(lang, 'expenses.ocrReceiptTag')}</span>
                        </button>
                      )}
                      {onToggleSettled && (
                        <button
                          type="button"
                          className={`btn btn-xs ${isSettled ? 'btn-live' : ''}`}
                          style={{ padding: '1px 6px', fontSize: 10 }}
                          onClick={() => onToggleSettled(ex.id)}
                        >
                          {isSettled ? t(lang, 'expenses.settled') : t(lang, 'expenses.unsettled')}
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
                        <div className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {formatMoney(ex.amount, ex.currency)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-xs btn-danger"
                      onClick={() => handleDeleteWithMedia(ex)}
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
              <div style={{ fontSize: 12.5, color: 'var(--live-green-text)', fontWeight: 600 }}>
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
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-light)',
                      borderRadius: 8,
                      fontSize: 12.5,
                    }}
                  >
                    <div>
                      <strong>{tr.from}</strong>{' '}
                      <span style={{ color: 'var(--text-muted)' }}>{t(lang, 'expenses.paysTo')}</span>{' '}
                      <strong style={{ color: 'var(--accent-text)' }}>{tr.to}</strong>
                    </div>
                    <div className="num" style={{ textAlign: 'right' }}>
                      <strong>{formatMoney(tr.amountHkd, 'HKD')}</strong>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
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
                    borderBottom: '1px solid var(--border-light)',
                  }}
                >
                  <strong>{b.member}</strong>
                  <span className="num" style={{ color: 'var(--text-muted)' }}>
                    {t(lang, 'expenses.paid')}: {formatMoney(b.paidHkd, 'HKD')}
                  </span>
                  <span className="num" style={{ color: 'var(--text-muted)' }}>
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
              <Doughnut data={catChartData} options={doughnutOptions} />
            </div>
          </div>
          <div className="panel-card">
            <strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
              {t(lang, 'expenses.chartDay')}
            </strong>
            <div className="chart-box">
              <Bar data={dayChartData} options={barOptions} />
            </div>
          </div>
        </div>
      )}
      {receiptPreview &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setReceiptPreview(null)}>
            <div className="modal-card" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <strong style={{ fontSize: 13.5 }}>{receiptPreview.desc}</strong>
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={() => setReceiptPreview(null)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="modal-body" style={{ textAlign: 'center' }}>
                <img
                  src={receiptPreview.dataUrl}
                  alt={receiptPreview.desc}
                  style={{ maxWidth: '100%', maxHeight: '70dvh', borderRadius: 8, border: '1px solid var(--border-light)' }}
                />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
