import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Home, TrendingUp, Plus, X, ChevronLeft, ChevronRight, Trash2,
  Utensils, Car, ShoppingBag, Receipt, Film, HeartPulse, MoreHorizontal
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';

const CATEGORIES = [
  { id: 'food', label: 'Food', icon: Utensils, color: '#FF9500' },
  { id: 'transport', label: 'Transport', icon: Car, color: '#007AFF' },
  { id: 'shopping', label: 'Shopping', icon: ShoppingBag, color: '#FF2D55' },
  { id: 'bills', label: 'Bills', icon: Receipt, color: '#5856D6' },
  { id: 'fun', label: 'Fun', icon: Film, color: '#34C759' },
  { id: 'health', label: 'Health', icon: HeartPulse, color: '#FF3B30' },
  { id: 'other', label: 'Other', icon: MoreHorizontal, color: '#8E8E93' },
];

const C = {
  bg: '#EFEFF4',
  card: '#FFFFFF',
  label: '#1C1C1E',
  secondary: '#8E8E93',
  tertiary: '#C7C7CC',
  separator: '#EDEDF0',
  blue: '#007AFF',
};

const btnReset = { background: 'none', border: 'none', padding: 0, cursor: 'pointer' };

const pad2 = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
const monthKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
const monthKeyFromDateStr = (s) => s.slice(0, 7);
const monthLabel = (key) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};
const monthShortLabel = (key) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short' }) + " '" + String(y).slice(2);
};
const formatCurrency = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n || 0);
const formatDayHeader = (dateStr) => {
  const today = todayISO();
  const yd = new Date();
  yd.setDate(yd.getDate() - 1);
  const yesterdayISO = `${yd.getFullYear()}-${pad2(yd.getMonth() + 1)}-${pad2(yd.getDate())}`;
  if (dateStr === today) return 'Today';
  if (dateStr === yesterdayISO) return 'Yesterday';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};
const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Each month's entries live under their own storage key, and a single small
// "summary" key holds just the monthly totals. This keeps memory low: the graph
// reads only the tiny summary index, and opening a given month fetches just
// that month's compact entries (short field names: a=amount, c=category, d=date, n=note)
// — years of history never have to be loaded at once.
async function loadMonth(key) {
  try {
    const res = await window.storage.get(`expenses:${key}`, false);
    return res && res.value ? JSON.parse(res.value) : [];
  } catch {
    return [];
  }
}
async function loadSummary() {
  try {
    const res = await window.storage.get('summary', false);
    return res && res.value ? JSON.parse(res.value) : {};
  } catch {
    return {};
  }
}

export default function ExpenseTracker() {
  const [activeTab, setActiveTab] = useState('home');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formAmount, setFormAmount] = useState('');
  const [formCategory, setFormCategory] = useState('food');
  const [formDate, setFormDate] = useState(todayISO());
  const [formNote, setFormNote] = useState('');
  const [saving, setSaving] = useState(false);
  const isFirst = useRef(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [sum, exp] = await Promise.all([loadSummary(), loadMonth(monthKey(currentDate))]);
      setSummary(sum);
      setExpenses(exp);
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isFirst.current) { isFirst.current = false; return; }
    (async () => {
      setLoading(true);
      const exp = await loadMonth(monthKey(currentDate));
      setExpenses(exp);
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentDate]);

  const curKey = monthKey(currentDate);
  const isCurrentMonth = curKey === monthKey(new Date());
  const monthTotal = summary[curKey] || 0;

  const prevMonth = () => setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const nextMonth = () => { if (!isCurrentMonth) setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)); };

  const trend = useMemo(() => {
    const prevKey = monthKey(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    const prevTotal = summary[prevKey];
    if (!prevTotal) return null;
    const pct = ((monthTotal - prevTotal) / prevTotal) * 100;
    return { pct, up: pct >= 0 };
  }, [summary, currentDate, monthTotal]);

  const grouped = useMemo(() => {
    const map = {};
    for (const e of expenses) {
      if (!map[e.d]) map[e.d] = [];
      map[e.d].push(e);
    }
    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [expenses]);

  const chartData = useMemo(() => {
    return Object.entries(summary)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, total]) => ({ key, month: monthShortLabel(key), total }));
  }, [summary]);

  const avgMonthly = useMemo(() => {
    const vals = Object.values(summary);
    if (!vals.length) return 0;
    return vals.reduce((s, v) => s + v, 0) / vals.length;
  }, [summary]);

  const categoryData = useMemo(() => {
    const map = {};
    for (const e of expenses) map[e.c] = (map[e.c] || 0) + e.a;
    return CATEGORIES.filter((c) => map[c.id]).map((c) => ({ name: c.label, value: map[c.id], color: c.color }));
  }, [expenses]);

  const resetForm = () => {
    setFormAmount('');
    setFormCategory('food');
    setFormDate(todayISO());
    setFormNote('');
  };
  const closeModal = () => { setShowAddModal(false); resetForm(); };

  const handleAdd = async () => {
    const amt = Math.round(parseFloat(formAmount) * 100) / 100;
    if (!amt || amt <= 0) return;
    setSaving(true);
    const entry = { id: makeId(), a: amt, c: formCategory, d: formDate, n: formNote.trim() };
    const targetKey = monthKeyFromDateStr(formDate);
    try {
      const base = targetKey === curKey ? expenses : await loadMonth(targetKey);
      const updated = [...base, entry].sort((a, b) => b.d.localeCompare(a.d));
      const total = updated.reduce((s, e) => s + e.a, 0);
      const newSummary = { ...summary, [targetKey]: total };
      await window.storage.set(`expenses:${targetKey}`, JSON.stringify(updated), false);
      await window.storage.set('summary', JSON.stringify(newSummary), false);
      setSummary(newSummary);
      if (targetKey === curKey) setExpenses(updated);
      closeModal();
    } catch (err) {
      console.error('Failed to save expense', err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    const updated = expenses.filter((e) => e.id !== id);
    const total = updated.reduce((s, e) => s + e.a, 0);
    const newSummary = { ...summary };
    try {
      if (updated.length === 0) {
        delete newSummary[curKey];
        await window.storage.delete(`expenses:${curKey}`, false);
      } else {
        newSummary[curKey] = total;
        await window.storage.set(`expenses:${curKey}`, JSON.stringify(updated), false);
      }
      await window.storage.set('summary', JSON.stringify(newSummary), false);
      setExpenses(updated);
      setSummary(newSummary);
    } catch (err) {
      console.error('Failed to delete expense', err);
    }
  };

  const canSave = formAmount && parseFloat(formAmount) > 0 && !saving;

  return (
    <div style={{ minHeight: '100vh', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(160deg,#e9ebf5 0%,#f4f1ea 100%)', padding: 20, boxSizing: 'border-box', fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif" }}>
      <style>{`
        @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .modal-sheet { animation: slideUp 0.28s cubic-bezier(0.32,0.72,0,1); }
        .modal-backdrop { animation: fadeIn 0.2s ease-out; }
        .scroll-area::-webkit-scrollbar { display: none; }
        .press:active { transform: scale(0.96); }
        input:focus { box-shadow: 0 0 0 2px rgba(0,122,255,0.35); }
        @media (prefers-reduced-motion: reduce) {
          .modal-sheet, .modal-backdrop, .press:active { animation: none !important; transition: none !important; transform: none !important; }
        }
      `}</style>
      <div style={{ position: 'relative', width: '100%', maxWidth: 410, height: '100vh', maxHeight: 860, background: C.bg, borderRadius: 40, boxShadow: '0 30px 60px rgba(20,20,40,0.25)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>

        <div style={{ padding: '20px 20px 8px', flexShrink: 0 }}>
          <div style={{ fontSize: 28, fontWeight: 700, color: C.label, letterSpacing: -0.4 }}>Expenses</div>
        </div>

        <div className="scroll-area" style={{ flex: 1, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300, color: C.tertiary, fontSize: 14 }}>Loading…</div>
          ) : activeTab === 'home' ? (
            <div>
              <div style={{ padding: '4px 20px 18px', textAlign: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 10 }}>
                  <button aria-label="Previous month" onClick={prevMonth} className="press" style={btnReset}>
                    <ChevronLeft size={18} color={C.secondary} />
                  </button>
                  <span style={{ fontSize: 12, fontWeight: 600, color: C.secondary, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {monthLabel(curKey)}
                  </span>
                  <button aria-label="Next month" onClick={nextMonth} disabled={isCurrentMonth} className="press" style={{ ...btnReset, opacity: isCurrentMonth ? 0.25 : 1 }}>
                    <ChevronRight size={18} color={C.secondary} />
                  </button>
                </div>
                <div style={{ fontSize: 42, fontWeight: 700, color: C.label, fontVariantNumeric: 'tabular-nums' }}>
                  {formatCurrency(monthTotal)}
                </div>
                {trend && (
                  <div style={{ fontSize: 12, color: trend.up ? '#FF3B30' : '#34C759', marginTop: 4, fontWeight: 500 }}>
                    {trend.up ? '▲' : '▼'} {Math.abs(trend.pct).toFixed(0)}% vs last month
                  </div>
                )}
              </div>

              {grouped.length === 0 ? (
                <div style={{ textAlign: 'center', color: C.tertiary, fontSize: 14, padding: '40px 30px' }}>
                  Nothing logged for this month yet. Tap + to add your first expense.
                </div>
              ) : (
                grouped.map(([date, items]) => (
                  <div key={date} style={{ marginBottom: 18 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 20px 6px' }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: C.secondary, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        {formatDayHeader(date)}
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 500, color: C.tertiary }}>
                        {formatCurrency(items.reduce((s, e) => s + e.a, 0))}
                      </span>
                    </div>
                    <div style={{ margin: '0 16px', background: C.card, borderRadius: 18, overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                      {items.map((e, i) => {
                        const cat = CATEGORIES.find((c) => c.id === e.c) || CATEGORIES[CATEGORIES.length - 1];
                        const Icon = cat.icon;
                        return (
                          <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderBottom: i === items.length - 1 ? 'none' : `1px solid ${C.separator}` }}>
                            <div style={{ width: 34, height: 34, borderRadius: 17, background: cat.color + '20', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <Icon size={16} color={cat.color} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 14, fontWeight: 500, color: C.label, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {e.n || cat.label}
                              </div>
                              {e.n && <div style={{ fontSize: 11, color: C.tertiary }}>{cat.label}</div>}
                            </div>
                            <div style={{ fontSize: 14, fontWeight: 600, color: C.label, fontVariantNumeric: 'tabular-nums' }}>
                              {formatCurrency(e.a)}
                            </div>
                            <button aria-label="Delete expense" onClick={() => handleDelete(e.id)} className="press" style={{ ...btnReset, padding: 4 }}>
                              <Trash2 size={14} color={C.tertiary} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
              <div style={{ height: 90 }} />
            </div>
          ) : (
            <div style={{ padding: '4px 20px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: C.secondary, textTransform: 'uppercase', letterSpacing: 0.5 }}>Monthly Spending</span>
                {avgMonthly > 0 && <span style={{ fontSize: 11, color: C.tertiary }}>avg {formatCurrency(avgMonthly)}</span>}
              </div>
              <div style={{ background: C.card, borderRadius: 20, padding: '14px 10px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', height: 210, marginBottom: 26, boxSizing: 'border-box' }}>
                {chartData.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={C.separator} />
                      <XAxis dataKey="month" tick={{ fontSize: 10, fill: C.secondary }} axisLine={false} tickLine={false} />
                      <YAxis hide />
                      <Tooltip formatter={(v) => formatCurrency(v)} labelStyle={{ color: C.label, fontWeight: 600 }} contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,0.12)', fontSize: 12 }} />
                      <Bar dataKey="total" radius={[7, 7, 0, 0]} fill={C.blue} maxBarSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.tertiary, fontSize: 13, textAlign: 'center', padding: '0 20px' }}>
                    Add expenses to see monthly trends
                  </div>
                )}
              </div>

              <div style={{ fontSize: 12, fontWeight: 600, color: C.secondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 }}>
                {monthLabel(curKey)} by Category
              </div>
              <div style={{ background: C.card, borderRadius: 20, padding: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.04)', minHeight: 150, display: 'flex', alignItems: 'center', gap: 14, boxSizing: 'border-box' }}>
                {categoryData.length ? (
                  <>
                    <div style={{ width: 100, height: 100, flexShrink: 0 }}>
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie data={categoryData} dataKey="value" innerRadius={30} outerRadius={48} paddingAngle={3} stroke={C.card} strokeWidth={2}>
                            {categoryData.map((c, i) => <Cell key={i} fill={c.color} />)}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0 }}>
                      {[...categoryData].sort((a, b) => b.value - a.value).map((c, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, gap: 8 }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: C.label, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <span style={{ width: 7, height: 7, borderRadius: 4, background: c.color, display: 'inline-block', flexShrink: 0 }} />
                            {c.name}
                          </span>
                          <span style={{ fontWeight: 600, color: C.secondary, flexShrink: 0 }}>{formatCurrency(c.value)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div style={{ width: '100%', textAlign: 'center', color: C.tertiary, fontSize: 13, padding: '20px 0' }}>
                    No expenses this month yet
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {activeTab === 'home' && !loading && (
          <button
            aria-label="Add expense"
            onClick={() => setShowAddModal(true)}
            className="press"
            style={{ position: 'absolute', right: 20, bottom: 84, width: 56, height: 56, borderRadius: 28, background: C.blue, border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 20px rgba(0,122,255,0.4)', cursor: 'pointer' }}
          >
            <Plus size={26} color="#fff" />
          </button>
        )}

        <div style={{ display: 'flex', borderTop: `1px solid ${C.separator}`, background: 'rgba(255,255,255,0.92)', flexShrink: 0, paddingBottom: 4 }}>
          <button onClick={() => setActiveTab('home')} className="press" style={{ ...btnReset, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '9px 0 6px' }}>
            <Home size={21} color={activeTab === 'home' ? C.blue : C.tertiary} />
            <span style={{ fontSize: 10, fontWeight: 500, color: activeTab === 'home' ? C.blue : C.tertiary }}>Home</span>
          </button>
          <button onClick={() => setActiveTab('trends')} className="press" style={{ ...btnReset, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '9px 0 6px' }}>
            <TrendingUp size={21} color={activeTab === 'trends' ? C.blue : C.tertiary} />
            <span style={{ fontSize: 10, fontWeight: 500, color: activeTab === 'trends' ? C.blue : C.tertiary }}>Trends</span>
          </button>
        </div>

        {showAddModal && (
          <div style={{ position: 'absolute', inset: 0, zIndex: 50, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            <div className="modal-backdrop" onClick={closeModal} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)' }} />
            <div className="modal-sheet" style={{ position: 'relative', background: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: '10px 20px 28px', maxHeight: '86%', overflowY: 'auto', boxSizing: 'border-box' }}>
              <div style={{ width: 36, height: 4, background: C.separator, borderRadius: 2, margin: '0 auto 14px' }} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ width: 28 }} />
                <span style={{ fontSize: 16, fontWeight: 600, color: C.label }}>New Expense</span>
                <button aria-label="Close" onClick={closeModal} className="press" style={btnReset}>
                  <X size={20} color={C.tertiary} />
                </button>
              </div>

              <div style={{ textAlign: 'center', margin: '18px 0 22px' }}>
                <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 4 }}>
                  <span style={{ fontSize: 24, color: C.tertiary, fontWeight: 600 }}>₹</span>
                  <input
                    type="number" inputMode="decimal" min="0" step="0.01" autoFocus
                    placeholder="0.00" value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    style={{ fontSize: 38, fontWeight: 700, color: C.label, border: 'none', outline: 'none', width: 170, textAlign: 'center', background: 'transparent', borderRadius: 8 }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 18 }}>
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = formCategory === cat.id;
                  return (
                    <button key={cat.id} onClick={() => setFormCategory(cat.id)} className="press" style={{ ...btnReset, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                      <div style={{ width: 46, height: 46, borderRadius: 23, background: active ? cat.color : cat.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background 0.15s' }}>
                        <Icon size={19} color={active ? '#fff' : cat.color} />
                      </div>
                      <span style={{ fontSize: 10, color: active ? C.label : C.secondary, fontWeight: active ? 600 : 400 }}>{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              <input
                type="text" placeholder="Add a note (optional)" value={formNote}
                onChange={(e) => setFormNote(e.target.value)}
                style={{ width: '100%', boxSizing: 'border-box', padding: '13px 15px', background: C.bg, border: 'none', borderRadius: 14, fontSize: 14, color: C.label, marginBottom: 10, outline: 'none' }}
              />
              <input
                type="date" value={formDate} max={todayISO()}
                onChange={(e) => setFormDate(e.target.value)}
                style={{ width: '100%', boxSizing: 'border-box', padding: '13px 15px', background: C.bg, border: 'none', borderRadius: 14, fontSize: 14, color: C.label, marginBottom: 18, outline: 'none' }}
              />

              <button
                onClick={handleAdd} disabled={!canSave} className="press"
                style={{ width: '100%', boxSizing: 'border-box', padding: '15px 0', borderRadius: 16, background: C.blue, color: '#fff', fontSize: 15, fontWeight: 600, border: 'none', cursor: canSave ? 'pointer' : 'default', opacity: canSave ? 1 : 0.4 }}
              >
                {saving ? 'Saving…' : 'Save Expense'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
