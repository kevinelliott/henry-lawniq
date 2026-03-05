'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';
import {
  Property, ServiceLog, Expense, Business,
  SERVICE_TYPES, EXPENSE_CATEGORIES, MONTH_NAMES,
  calculateSeasonalForecast, calculateServiceProfitability,
  calculatePricingIntelligence, calculateRetentionRisk,
  calculateCashFlowGaps, calculateConcentrationRisk,
  calculateBusinessHealth, generateSampleData,
  MonthlyForecast, ServiceProfit, PricingInsight, RetentionRisk as RetentionRiskType,
  CashFlowGap, ConcentrationRisk, BusinessHealthScore,
} from '@/lib/intelligence';

// ─── Auth Gate ───
function AuthGate({ onAuth }: { onAuth: (user: User) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data, error: authError } = isSignUp
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
      if (data.user) onAuth(data.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Auth failed');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full">
        <div className="text-center mb-6">
          <div className="text-5xl mb-3">🌿</div>
          <h1 className="text-2xl font-bold text-gray-900">LawnIQ</h1>
          <p className="text-gray-500 mt-1">Seasonal Revenue Intelligence</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" required
            className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none" />
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" required minLength={6}
            className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none" />
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition disabled:opacity-50">
            {loading ? '...' : isSignUp ? 'Create Account' : 'Sign In'}
          </button>
        </form>
        <p className="text-center text-sm text-gray-500 mt-4">
          {isSignUp ? 'Have an account?' : 'No account?'}{' '}
          <button onClick={() => setIsSignUp(!isSignUp)} className="text-green-600 font-medium hover:underline">
            {isSignUp ? 'Sign in' : 'Sign up free'}
          </button>
        </p>
      </div>
    </div>
  );
}

// ─── Dashboard ───
type Tab = 'overview' | 'properties' | 'intelligence' | 'forecast' | 'expenses';

function Dashboard({ user }: { user: User }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [business, setBusiness] = useState<Business | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [logs] = useState<ServiceLog[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDemo, setShowDemo] = useState(false);

  // Computed intelligence
  const [forecast, setForecast] = useState<MonthlyForecast[]>([]);
  const [profitability, setProfitability] = useState<ServiceProfit[]>([]);
  const [pricing, setPricing] = useState<PricingInsight[]>([]);
  const [retention, setRetention] = useState<RetentionRiskType[]>([]);
  const [cashGaps, setCashGaps] = useState<CashFlowGap | null>(null);
  const [concentration, setConcentration] = useState<ConcentrationRisk | null>(null);
  const [health, setHealth] = useState<BusinessHealthScore | null>(null);

  // Modals
  const [showAddProperty, setShowAddProperty] = useState(false);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showSetup, setShowSetup] = useState(false);

  const runIntelligence = useCallback((props: Property[], exps: Expense[], biz: Business | null) => {
    const overhead = biz?.monthly_overhead || 0;
    const rate = biz?.hourly_rate || 50;
    const f = calculateSeasonalForecast(props, exps, overhead);
    const p = calculateServiceProfitability(props, logs, rate);
    const pr = calculatePricingIntelligence(props);
    const r = calculateRetentionRisk(props, logs);
    const g = calculateCashFlowGaps(f);
    const c = calculateConcentrationRisk(props);
    setForecast(f);
    setProfitability(p);
    setPricing(pr);
    setRetention(r);
    setCashGaps(g);
    setConcentration(c);
    setHealth(calculateBusinessHealth(f, p, r, c, g));
  }, [logs]);

  useEffect(() => {
    loadData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadData = async () => {
    setLoading(true);
    // Load or create business
    let { data: biz } = await supabase.from('businesses').select('*').eq('user_id', user.id).single();
    if (!biz) {
      const { data: newBiz } = await supabase.from('businesses').insert({ user_id: user.id, name: 'My Landscaping Business', hourly_rate: 50, monthly_overhead: 1300 }).select().single();
      biz = newBiz;
      setShowSetup(true);
    }
    setBusiness(biz);

    if (biz) {
      const { data: props } = await supabase.from('properties').select('*').eq('business_id', biz.id);
      const { data: exps } = await supabase.from('expenses').select('*').eq('business_id', biz.id);
      const p = props || [];
      const e = exps || [];
      setProperties(p);
      setExpenses(e);

      if (p.length === 0) setShowDemo(true);
      runIntelligence(p, e, biz);
    }
    setLoading(false);
  };

  const loadSampleData = async () => {
    if (!business) return;
    const sample = generateSampleData();
    // Insert properties
    for (const prop of sample.properties) {
      await supabase.from('properties').insert({ ...prop, id: undefined, business_id: business.id, created_at: undefined });
    }
    // Insert expenses
    for (const exp of sample.expenses) {
      await supabase.from('expenses').insert({ ...exp, id: undefined, business_id: business.id, created_at: undefined });
    }
    setShowDemo(false);
    await loadData();
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.reload();
  };

  // Print report
  const printReport = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const totalRevenue = forecast.reduce((s, f) => s + f.projectedRevenue, 0);
    const totalExpenses = forecast.reduce((s, f) => s + f.projectedExpenses, 0);
    
    printWindow.document.write(`<!DOCTYPE html><html><head><title>LawnIQ — ${business?.name} Report</title>
    <style>
      body { font-family: Georgia, serif; max-width: 800px; margin: 40px auto; padding: 20px; color: #1a1a1a; line-height: 1.6; }
      h1 { font-size: 28px; border-bottom: 3px solid #16a34a; padding-bottom: 8px; }
      h2 { font-size: 20px; color: #16a34a; margin-top: 32px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
      .score { font-size: 48px; font-weight: bold; text-align: center; color: #16a34a; margin: 20px 0; }
      table { width: 100%; border-collapse: collapse; margin: 12px 0; }
      th, td { padding: 8px 12px; border-bottom: 1px solid #e5e7eb; text-align: left; }
      th { background: #f9fafb; font-weight: 600; }
      .danger { color: #dc2626; } .warning { color: #f59e0b; } .good { color: #16a34a; }
      .gap { background: #fef2f2; } .peak { background: #f0fdf4; }
      .footer { margin-top: 40px; text-align: center; color: #9ca3af; font-size: 12px; }
      @media print { body { margin: 0; } }
    </style></head><body>
    <h1>🌿 LawnIQ — Business Intelligence Report</h1>
    <p><strong>${business?.name}</strong> · Generated ${new Date().toLocaleDateString()}</p>
    
    <div class="score">${health?.grade || 'N/A'} <span style="font-size:18px;color:#666">(${health?.score || 0}/100)</span></div>
    <p style="text-align:center;color:#666">Overall Business Health Score</p>
    
    <h2>📊 Annual Summary</h2>
    <table>
      <tr><td>Projected Annual Revenue</td><td><strong>$${totalRevenue.toLocaleString()}</strong></td></tr>
      <tr><td>Projected Annual Expenses</td><td>$${totalExpenses.toLocaleString()}</td></tr>
      <tr><td>Projected Net Profit</td><td class="${totalRevenue - totalExpenses >= 0 ? 'good' : 'danger'}"><strong>$${(totalRevenue - totalExpenses).toLocaleString()}</strong></td></tr>
      <tr><td>Active Properties</td><td>${properties.filter(p => p.status === 'active').length}</td></tr>
      <tr><td>Cash Flow Gap Months</td><td class="${(cashGaps?.gapMonths.length || 0) > 0 ? 'danger' : 'good'}">${cashGaps?.gapMonths.join(', ') || 'None'}</td></tr>
      <tr><td>Diversification Grade</td><td>${concentration?.diversificationGrade || 'N/A'}</td></tr>
    </table>
    
    <h2>📈 Monthly Cash Flow Forecast</h2>
    <table>
      <tr><th>Month</th><th>Revenue</th><th>Expenses</th><th>Net</th><th>Properties</th></tr>
      ${forecast.map(f => `<tr class="${f.isGapMonth ? 'gap' : f.projectedRevenue > 3000 ? 'peak' : ''}">
        <td>${f.monthName}</td><td>$${f.projectedRevenue.toLocaleString()}</td><td>$${f.projectedExpenses.toLocaleString()}</td>
        <td class="${f.netCashFlow >= 0 ? 'good' : 'danger'}"><strong>$${f.netCashFlow.toLocaleString()}</strong></td>
        <td>${f.activeProperties}</td></tr>`).join('')}
    </table>
    ${cashGaps ? `<p><strong>💡 Recommendation:</strong> ${cashGaps.suggestedAction}</p>` : ''}
    
    <h2>💰 Service Profitability</h2>
    <table>
      <tr><th>Service</th><th>Revenue</th><th>Net Profit</th><th>Margin</th><th>$/Hour</th><th>Class</th></tr>
      ${profitability.map(s => `<tr>
        <td>${s.icon} ${s.label}</td><td>$${s.totalRevenue.toLocaleString()}</td><td class="${s.netProfit >= 0 ? 'good' : 'danger'}">$${s.netProfit.toLocaleString()}</td>
        <td>${s.profitMargin}%</td><td>$${s.effectiveHourlyRate}</td>
        <td>${s.classification === 'star' ? '⭐ Star' : s.classification === 'workhorse' ? '🐴 Workhorse' : s.classification === 'puzzle' ? '🧩 Puzzle' : '🐕 Dog'}</td></tr>`).join('')}
    </table>
    
    <h2>💲 Pricing Intelligence</h2>
    <table>
      <tr><th>Client</th><th>Current</th><th>Suggested</th><th>Delta</th></tr>
      ${pricing.filter(p => Math.abs(p.priceDeltaPct) > 10).map(p => `<tr>
        <td>${p.clientName}</td><td>$${p.currentPrice}</td><td>$${p.suggestedPrice}</td>
        <td class="${p.isUnderpriced ? 'danger' : 'good'}">${p.priceDelta > 0 ? '+' : ''}$${p.priceDelta} (${p.priceDeltaPct > 0 ? '+' : ''}${p.priceDeltaPct}%)</td></tr>`).join('')}
    </table>
    
    <h2>⚠️ Client Retention Risk</h2>
    <table>
      <tr><th>Client</th><th>Risk</th><th>Monthly Revenue</th><th>Factors</th></tr>
      ${retention.filter(r => r.riskScore > 0).map(r => `<tr>
        <td>${r.clientName}</td><td class="${r.riskLevel === 'critical' || r.riskLevel === 'high' ? 'danger' : r.riskLevel === 'medium' ? 'warning' : 'good'}">${r.riskLevel.toUpperCase()}</td>
        <td>$${r.monthlyRevenue}</td><td>${r.riskFactors.join('; ') || 'None'}</td></tr>`).join('')}
    </table>
    
    <h2>🎯 Revenue Concentration</h2>
    <p><strong>Grade: ${concentration?.diversificationGrade}</strong> — ${concentration?.recommendation}</p>
    <p>Top client: ${concentration?.topClientName} (${concentration?.topClientPct}% of revenue, $${concentration?.topClientRevenue?.toLocaleString()}/yr)</p>
    
    <div class="footer">
      <p>Generated by LawnIQ — Seasonal Revenue Intelligence for Landscaping Businesses</p>
      <p>lawniq.vercel.app</p>
    </div>
    </body></html>`);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 500);
  };

  if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center"><div className="text-2xl">🌿 Loading...</div></div>;

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'overview', label: 'Overview', icon: '📊' },
    { id: 'forecast', label: 'Cash Flow', icon: '📈' },
    { id: 'intelligence', label: 'Intelligence', icon: '🧠' },
    { id: 'properties', label: 'Properties', icon: '🏠' },
    { id: 'expenses', label: 'Expenses', icon: '💳' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🌿</span>
          <div>
            <h1 className="font-bold text-lg text-gray-900">LawnIQ</h1>
            <p className="text-xs text-gray-500">{business?.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={printReport} className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition">📄 Print Report</button>
          <button onClick={() => setShowSetup(true)} className="px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">⚙️</button>
          <button onClick={handleSignOut} className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700">Sign Out</button>
        </div>
      </header>

      {/* Tabs */}
      <nav className="bg-white border-b border-gray-200 px-4 flex gap-1 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition ${tab === t.id ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </nav>

      <main className="max-w-7xl mx-auto p-4 space-y-6">
        {/* Sample data prompt */}
        {showDemo && (
          <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center">
            <p className="text-lg font-semibold text-green-800 mb-2">Welcome to LawnIQ! 🌿</p>
            <p className="text-green-700 mb-4">Start fresh or load sample data to explore the intelligence features.</p>
            <button onClick={loadSampleData} className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium">
              Load Sample Data (12 properties)
            </button>
          </div>
        )}

        {tab === 'overview' && <OverviewTab health={health} forecast={forecast} profitability={profitability} cashGaps={cashGaps} concentration={concentration} properties={properties} retention={retention} />}
        {tab === 'forecast' && <ForecastTab forecast={forecast} cashGaps={cashGaps} />}
        {tab === 'intelligence' && <IntelligenceTab profitability={profitability} pricing={pricing} retention={retention} concentration={concentration} />}
        {tab === 'properties' && <PropertiesTab properties={properties} business={business!} onAdd={() => setShowAddProperty(true)} onRefresh={loadData} />}
        {tab === 'expenses' && <ExpensesTab expenses={expenses} business={business!} onAdd={() => setShowAddExpense(true)} onRefresh={loadData} />}
      </main>

      {/* Modals */}
      {showAddProperty && <AddPropertyModal businessId={business!.id} onClose={() => { setShowAddProperty(false); loadData(); }} />}
      {showAddExpense && <AddExpenseModal businessId={business!.id} onClose={() => { setShowAddExpense(false); loadData(); }} />}
      {showSetup && <SetupModal business={business!} onClose={() => { setShowSetup(false); loadData(); }} />}
    </div>
  );
}

// ─── Tab: Overview ───
function OverviewTab({ health, forecast, profitability, cashGaps, concentration, properties, retention }: {
  health: BusinessHealthScore | null; forecast: MonthlyForecast[]; profitability: ServiceProfit[];
  cashGaps: CashFlowGap | null; concentration: ConcentrationRisk | null; properties: Property[]; retention: RetentionRiskType[];
}) {
  const totalRevenue = forecast.reduce((s, f) => s + f.projectedRevenue, 0);
  const totalExpenses = forecast.reduce((s, f) => s + f.projectedExpenses, 0);
  const atRiskClients = retention.filter(r => r.riskLevel === 'high' || r.riskLevel === 'critical');
  const atRiskRevenue = atRiskClients.reduce((s, r) => s + r.monthlyRevenue * 12, 0);

  const gradeColors: Record<string, string> = { A: 'text-green-600', B: 'text-green-500', C: 'text-yellow-500', D: 'text-orange-500', F: 'text-red-500' };

  return (
    <div className="space-y-6">
      {/* Health Score */}
      {health && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">Business Health Score</h2>
            <div className="text-right">
              <div className={`text-5xl font-bold ${gradeColors[health.grade] || 'text-gray-500'}`}>{health.grade}</div>
              <div className="text-sm text-gray-500">{health.score}/100</div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {health.factors.map(f => (
              <div key={f.name} className={`p-3 rounded-lg ${f.status === 'good' ? 'bg-green-50' : f.status === 'warning' ? 'bg-yellow-50' : 'bg-red-50'}`}>
                <div className="text-xs text-gray-500">{f.name}</div>
                <div className={`text-lg font-bold ${f.status === 'good' ? 'text-green-700' : f.status === 'warning' ? 'text-yellow-700' : 'text-red-700'}`}>
                  {f.score}/{f.maxScore}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard label="Annual Revenue" value={`$${totalRevenue.toLocaleString()}`} icon="💰" color="green" />
        <MetricCard label="Net Profit" value={`$${(totalRevenue - totalExpenses).toLocaleString()}`} icon="📈" color={totalRevenue - totalExpenses >= 0 ? 'green' : 'red'} />
        <MetricCard label="Active Properties" value={String(properties.filter(p => p.status === 'active').length)} icon="🏠" color="blue" />
        <MetricCard label="Cash Gap Months" value={String(cashGaps?.gapMonths.length || 0)} icon="⚠️" color={cashGaps && cashGaps.gapMonths.length > 0 ? 'red' : 'green'} />
      </div>

      {/* Cash Flow Mini Chart */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="font-bold text-gray-900 mb-4">Monthly Cash Flow Overview</h3>
        <div className="flex items-end gap-1 h-40">
          {forecast.map(f => {
            const maxVal = Math.max(...forecast.map(x => Math.abs(x.netCashFlow)), 1);
            const height = Math.abs(f.netCashFlow) / maxVal * 100;
            return (
              <div key={f.month} className="flex-1 flex flex-col items-center gap-1">
                <div className="text-[10px] text-gray-500 font-medium">${Math.round(f.netCashFlow / 1000)}k</div>
                <div className="w-full flex items-end justify-center" style={{ height: '100px' }}>
                  <div className={`w-full max-w-[40px] rounded-t ${f.isGapMonth ? 'bg-red-400' : 'bg-green-400'}`}
                    style={{ height: `${Math.max(height, 4)}%` }} />
                </div>
                <div className="text-[10px] text-gray-400">{f.monthName}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* At Risk Revenue */}
      {atRiskClients.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <h3 className="font-bold text-red-800">⚠️ Revenue at Risk: ${atRiskRevenue.toLocaleString()}/year</h3>
          <p className="text-red-700 text-sm mt-1">{atRiskClients.length} client{atRiskClients.length > 1 ? 's' : ''} flagged as high/critical risk. Address these to protect revenue.</p>
          <div className="mt-2 space-y-1">
            {atRiskClients.slice(0, 3).map(r => (
              <div key={r.propertyId} className="text-sm text-red-700">• {r.clientName} — ${r.monthlyRevenue}/mo — {r.riskFactors[0]}</div>
            ))}
          </div>
        </div>
      )}

      {/* Top Services */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="font-bold text-gray-900 mb-3">Service Profitability Matrix</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {profitability.slice(0, 4).map(s => (
            <div key={s.serviceType} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
              <span className="text-2xl">{s.icon}</span>
              <div className="flex-1">
                <div className="font-medium text-sm">{s.label}</div>
                <div className="text-xs text-gray-500">${s.totalRevenue.toLocaleString()} revenue · {s.profitMargin}% margin</div>
              </div>
              <span className={`text-xs font-bold px-2 py-1 rounded ${
                s.classification === 'star' ? 'bg-yellow-100 text-yellow-800' :
                s.classification === 'workhorse' ? 'bg-blue-100 text-blue-800' :
                s.classification === 'puzzle' ? 'bg-purple-100 text-purple-800' :
                'bg-red-100 text-red-800'
              }`}>{s.classification === 'star' ? '⭐ Star' : s.classification === 'workhorse' ? '🐴 Workhorse' : s.classification === 'puzzle' ? '🧩 Puzzle' : '🐕 Dog'}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Concentration */}
      {concentration && (
        <div className={`rounded-xl border p-4 ${concentration.diversificationGrade === 'A' || concentration.diversificationGrade === 'B' ? 'bg-green-50 border-green-200' : concentration.diversificationGrade === 'C' ? 'bg-yellow-50 border-yellow-200' : 'bg-red-50 border-red-200'}`}>
          <h3 className="font-bold text-gray-900">Revenue Diversification: {concentration.diversificationGrade}</h3>
          <p className="text-sm text-gray-700 mt-1">{concentration.recommendation}</p>
        </div>
      )}
    </div>
  );
}

function MetricCard({ label, value, icon, color }: { label: string; value: string; icon: string; color: string }) {
  const colorMap: Record<string, string> = { green: 'bg-green-50 text-green-700', red: 'bg-red-50 text-red-700', blue: 'bg-blue-50 text-blue-700' };
  return (
    <div className={`rounded-xl border border-gray-200 p-4 ${colorMap[color] || 'bg-gray-50'}`}>
      <div className="flex items-center gap-2 mb-1">
        <span>{icon}</span>
        <span className="text-xs font-medium text-gray-500">{label}</span>
      </div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  );
}

// ─── Tab: Forecast ───
function ForecastTab({ forecast, cashGaps }: { forecast: MonthlyForecast[]; cashGaps: CashFlowGap | null }) {
  const totalRevenue = forecast.reduce((s, f) => s + f.projectedRevenue, 0);
  const peakMonth = forecast.reduce((best, f) => f.projectedRevenue > best.projectedRevenue ? f : best, forecast[0]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">📈 12-Month Cash Flow Forecast</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 text-gray-500 font-medium">Month</th>
                <th className="text-right py-2 text-gray-500 font-medium">Revenue</th>
                <th className="text-right py-2 text-gray-500 font-medium">Expenses</th>
                <th className="text-right py-2 text-gray-500 font-medium">Net</th>
                <th className="text-right py-2 text-gray-500 font-medium">Properties</th>
                <th className="text-center py-2 text-gray-500 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {forecast.map(f => (
                <tr key={f.month} className={`border-b border-gray-100 ${f.isGapMonth ? 'bg-red-50' : f.month === peakMonth?.month ? 'bg-green-50' : ''}`}>
                  <td className="py-2 font-medium">{f.monthName}</td>
                  <td className="py-2 text-right text-green-700">${f.projectedRevenue.toLocaleString()}</td>
                  <td className="py-2 text-right text-gray-500">${f.projectedExpenses.toLocaleString()}</td>
                  <td className={`py-2 text-right font-bold ${f.netCashFlow >= 0 ? 'text-green-700' : 'text-red-600'}`}>${f.netCashFlow.toLocaleString()}</td>
                  <td className="py-2 text-right text-gray-500">{f.activeProperties}</td>
                  <td className="py-2 text-center">{f.isGapMonth ? '🔴' : '🟢'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-300 font-bold">
                <td className="py-2">Total</td>
                <td className="py-2 text-right text-green-700">${totalRevenue.toLocaleString()}</td>
                <td className="py-2 text-right text-gray-500">${forecast.reduce((s, f) => s + f.projectedExpenses, 0).toLocaleString()}</td>
                <td className={`py-2 text-right ${totalRevenue - forecast.reduce((s, f) => s + f.projectedExpenses, 0) >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                  ${(totalRevenue - forecast.reduce((s, f) => s + f.projectedExpenses, 0)).toLocaleString()}
                </td>
                <td></td><td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Cash Flow Gap Analysis */}
      {cashGaps && (
        <div className={`rounded-xl border p-6 ${cashGaps.gapMonths.length > 0 ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
          <h3 className="font-bold text-lg mb-3">🔍 Cash Flow Gap Analysis</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div>
              <div className="text-xs text-gray-500">Gap Months</div>
              <div className="text-lg font-bold">{cashGaps.gapMonths.length > 0 ? cashGaps.gapMonths.join(', ') : 'None'}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Total Gap Amount</div>
              <div className="text-lg font-bold text-red-600">${cashGaps.totalGapAmount.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Reserve Needed</div>
              <div className="text-lg font-bold">${cashGaps.reserveNeeded.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Winter Revenue %</div>
              <div className="text-lg font-bold">{cashGaps.winterRevenuePercentage}%</div>
            </div>
          </div>
          <div className="bg-white/60 rounded-lg p-4">
            <p className="text-sm font-medium">💡 Recommendation</p>
            <p className="text-sm mt-1">{cashGaps.suggestedAction}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tab: Intelligence ───
function IntelligenceTab({ profitability, pricing, retention, concentration }: {
  profitability: ServiceProfit[]; pricing: PricingInsight[]; retention: RetentionRiskType[]; concentration: ConcentrationRisk | null;
}) {
  const underpricedRevenue = pricing.filter(p => p.isUnderpriced).reduce((s, p) => s + (p.priceDelta * 4.33 * 8), 0); // monthly × 8 months season
  
  return (
    <div className="space-y-6">
      {/* Pricing Intelligence */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-1">💲 Pricing Intelligence</h2>
        {underpricedRevenue > 0 && (
          <p className="text-sm text-red-600 mb-4">⚠️ You&apos;re leaving an estimated <strong>${Math.round(underpricedRevenue).toLocaleString()}/year</strong> on the table from underpriced properties.</p>
        )}
        <div className="space-y-2">
          {pricing.map(p => (
            <div key={p.propertyId} className={`p-3 rounded-lg border ${p.isUnderpriced ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'}`}>
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm">{p.clientName}</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">${p.currentPrice}/visit</span>
                  <span className="text-gray-400">→</span>
                  <span className={`text-sm font-bold ${p.isUnderpriced ? 'text-red-600' : 'text-green-600'}`}>${p.suggestedPrice}/visit</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${p.priceDelta > 0 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                    {p.priceDelta > 0 ? '+' : ''}{p.priceDeltaPct}%
                  </span>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-1">{p.reasoning}</p>
            </div>
          ))}
          {pricing.length === 0 && <p className="text-gray-500 text-sm">Add properties with lot sizes to see pricing intelligence.</p>}
        </div>
      </div>

      {/* Service Profitability Matrix */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">📊 Service Profitability Matrix</h2>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="p-3 rounded-lg bg-yellow-50 border border-yellow-200">
            <div className="text-sm font-bold text-yellow-800">⭐ Stars</div>
            <div className="text-xs text-yellow-700">High revenue + High margin — Invest more</div>
          </div>
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
            <div className="text-sm font-bold text-blue-800">🐴 Workhorses</div>
            <div className="text-xs text-blue-700">High revenue + Low margin — Optimize costs</div>
          </div>
          <div className="p-3 rounded-lg bg-purple-50 border border-purple-200">
            <div className="text-sm font-bold text-purple-800">🧩 Puzzles</div>
            <div className="text-xs text-purple-700">Low revenue + High margin — Market harder</div>
          </div>
          <div className="p-3 rounded-lg bg-red-50 border border-red-200">
            <div className="text-sm font-bold text-red-800">🐕 Dogs</div>
            <div className="text-xs text-red-700">Low revenue + Low margin — Consider dropping</div>
          </div>
        </div>
        <div className="space-y-2">
          {profitability.map(s => (
            <div key={s.serviceType} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
              <span className="text-2xl">{s.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm">{s.label}</div>
                <div className="text-xs text-gray-500">
                  ${s.totalRevenue.toLocaleString()} rev · ${s.netProfit.toLocaleString()} profit · {s.profitMargin}% margin · ${s.effectiveHourlyRate}/hr · {s.propertyCount} properties
                </div>
              </div>
              <span className={`text-xs font-bold px-2 py-1 rounded shrink-0 ${
                s.classification === 'star' ? 'bg-yellow-100 text-yellow-800' :
                s.classification === 'workhorse' ? 'bg-blue-100 text-blue-800' :
                s.classification === 'puzzle' ? 'bg-purple-100 text-purple-800' :
                'bg-red-100 text-red-800'
              }`}>{s.classification === 'star' ? '⭐ Star' : s.classification === 'workhorse' ? '🐴 Workhorse' : s.classification === 'puzzle' ? '🧩 Puzzle' : '🐕 Dog'}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Client Retention Radar */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">⚠️ Client Retention Radar</h2>
        <div className="space-y-2">
          {retention.map(r => (
            <div key={r.propertyId} className={`p-3 rounded-lg border ${
              r.riskLevel === 'critical' ? 'bg-red-50 border-red-200' :
              r.riskLevel === 'high' ? 'bg-orange-50 border-orange-200' :
              r.riskLevel === 'medium' ? 'bg-yellow-50 border-yellow-200' :
              'bg-green-50 border-green-200'
            }`}>
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm">{r.clientName}</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">${r.monthlyRevenue}/mo</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    r.riskLevel === 'critical' ? 'bg-red-200 text-red-800' :
                    r.riskLevel === 'high' ? 'bg-orange-200 text-orange-800' :
                    r.riskLevel === 'medium' ? 'bg-yellow-200 text-yellow-800' :
                    'bg-green-200 text-green-800'
                  }`}>{r.riskLevel.toUpperCase()}</span>
                </div>
              </div>
              {r.riskFactors.length > 0 && <p className="text-xs text-gray-500 mt-1">Factors: {r.riskFactors.join(' · ')}</p>}
              <p className="text-xs text-gray-600 mt-1 italic">{r.recommendation}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Revenue Concentration */}
      {concentration && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">🎯 Revenue Concentration</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div className="p-3 bg-gray-50 rounded-lg">
              <div className="text-xs text-gray-500">Diversification Grade</div>
              <div className={`text-2xl font-bold ${concentration.diversificationGrade === 'A' || concentration.diversificationGrade === 'B' ? 'text-green-600' : 'text-red-600'}`}>{concentration.diversificationGrade}</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-lg">
              <div className="text-xs text-gray-500">Top Client</div>
              <div className="text-sm font-bold">{concentration.topClientName}</div>
              <div className="text-xs text-gray-500">{concentration.topClientPct}% of revenue</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-lg">
              <div className="text-xs text-gray-500">Top Client Revenue</div>
              <div className="text-lg font-bold">${concentration.topClientRevenue.toLocaleString()}/yr</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-lg">
              <div className="text-xs text-gray-500">Top 3 Concentration</div>
              <div className="text-lg font-bold">{concentration.top3Pct}%</div>
            </div>
          </div>
          <p className="text-sm text-gray-700">{concentration.recommendation}</p>
        </div>
      )}
    </div>
  );
}

// ─── Tab: Properties ───
function PropertiesTab({ properties, business, onAdd, onRefresh }: { properties: Property[]; business: Business; onAdd: () => void; onRefresh: () => void }) {
  const deleteProperty = async (id: string) => {
    if (!confirm('Delete this property?')) return;
    await supabase.from('properties').delete().eq('id', id);
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-gray-900">🏠 Properties ({properties.length})</h2>
        <button onClick={onAdd} className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700">+ Add Property</button>
      </div>
      <div className="space-y-2">
        {properties.map(p => {
          const meta = SERVICE_TYPES[p.service_type] || { label: p.service_type, icon: '🌿' };
          const freq = { weekly: 'Weekly', biweekly: 'Biweekly', monthly: 'Monthly', seasonal: 'Seasonal', one_time: 'One-time' }[p.frequency] || p.frequency;
          return (
            <div key={p.id} className="bg-white rounded-lg border border-gray-200 p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{meta.icon}</span>
                <div>
                  <div className="font-medium">{p.client_name}</div>
                  <div className="text-xs text-gray-500">{p.address} · {meta.label} · {freq} · ${p.price_per_visit}/visit</div>
                  <div className="text-xs text-gray-400">Active: {p.contract_months.map(m => MONTH_NAMES[m-1]).join(', ')} · {p.lot_size_sqft.toLocaleString()} sqft</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded-full ${p.status === 'active' ? 'bg-green-100 text-green-700' : p.status === 'at_risk' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
                  {p.status}
                </span>
                <button onClick={() => deleteProperty(p.id)} className="text-red-400 hover:text-red-600 text-sm">✕</button>
              </div>
            </div>
          );
        })}
        {properties.length === 0 && <p className="text-gray-500 text-center py-8">No properties yet. Add your first client property to get started.</p>}
      </div>
    </div>
  );
}

// ─── Tab: Expenses ───
function ExpensesTab({ expenses, business, onAdd, onRefresh }: { expenses: Expense[]; business: Business; onAdd: () => void; onRefresh: () => void }) {
  const deleteExpense = async (id: string) => {
    await supabase.from('expenses').delete().eq('id', id);
    onRefresh();
  };
  const totalMonthly = expenses.filter(e => e.recurring).reduce((s, e) => s + e.amount, 0);
  const totalOneTime = expenses.filter(e => !e.recurring).reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-gray-900">💳 Expenses</h2>
        <button onClick={onAdd} className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700">+ Add Expense</button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-lg border p-4">
          <div className="text-xs text-gray-500">Monthly Recurring</div>
          <div className="text-xl font-bold text-gray-900">${totalMonthly.toLocaleString()}/mo</div>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <div className="text-xs text-gray-500">Seasonal/One-time</div>
          <div className="text-xl font-bold text-gray-900">${totalOneTime.toLocaleString()}</div>
        </div>
      </div>
      <div className="space-y-2">
        {expenses.map(e => {
          const cat = EXPENSE_CATEGORIES.find(c => c.value === e.category) || { icon: '📋', label: e.category };
          return (
            <div key={e.id} className="bg-white rounded-lg border border-gray-200 p-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-xl">{cat.icon}</span>
                <div>
                  <div className="font-medium text-sm">{e.description || cat.label}</div>
                  <div className="text-xs text-gray-500">{cat.label} · {MONTH_NAMES[e.month - 1]} {e.year} {e.recurring ? '· 🔄 Recurring' : ''}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm">${e.amount.toLocaleString()}</span>
                <button onClick={() => deleteExpense(e.id)} className="text-red-400 hover:text-red-600 text-sm">✕</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Modals ───

function AddPropertyModal({ businessId, onClose }: { businessId: string; onClose: () => void }) {
  const [form, setForm] = useState({
    client_name: '', address: '', lot_size_sqft: 5000, service_type: 'mowing',
    frequency: 'weekly', price_per_visit: 50, contract_months: [3,4,5,6,7,8,9,10], status: 'active', notes: ''
  });
  const [saving, setSaving] = useState(false);

  const toggleMonth = (m: number) => {
    setForm(f => ({
      ...f,
      contract_months: f.contract_months.includes(m) ? f.contract_months.filter(x => x !== m) : [...f.contract_months, m].sort((a,b) => a-b)
    }));
  };

  const handleSave = async () => {
    if (!form.client_name) return;
    setSaving(true);
    await supabase.from('properties').insert({ ...form, business_id: businessId });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold mb-4">Add Property</h3>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-500 font-medium">Client Name *</label>
            <input value={form.client_name} onChange={e => setForm(f => ({...f, client_name: e.target.value}))}
              className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Johnson Residence" />
          </div>
          <div>
            <label className="text-xs text-gray-500 font-medium">Address</label>
            <input value={form.address} onChange={e => setForm(f => ({...f, address: e.target.value}))}
              className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="142 Oak Lane" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 font-medium">Lot Size (sqft)</label>
              <input type="number" value={form.lot_size_sqft} onChange={e => setForm(f => ({...f, lot_size_sqft: Number(e.target.value)}))}
                className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-500 font-medium">Price Per Visit ($)</label>
              <input type="number" value={form.price_per_visit} onChange={e => setForm(f => ({...f, price_per_visit: Number(e.target.value)}))}
                className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 font-medium">Service Type</label>
              <select value={form.service_type} onChange={e => setForm(f => ({...f, service_type: e.target.value}))}
                className="w-full px-3 py-2 border rounded-lg text-sm">
                {Object.entries(SERVICE_TYPES).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 font-medium">Frequency</label>
              <select value={form.frequency} onChange={e => setForm(f => ({...f, frequency: e.target.value}))}
                className="w-full px-3 py-2 border rounded-lg text-sm">
                <option value="weekly">Weekly</option>
                <option value="biweekly">Biweekly</option>
                <option value="monthly">Monthly</option>
                <option value="seasonal">Seasonal</option>
                <option value="one_time">One-time</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-500 font-medium">Active Months</label>
            <div className="flex flex-wrap gap-1 mt-1">
              {MONTH_NAMES.map((m, i) => (
                <button key={i} onClick={() => toggleMonth(i + 1)}
                  className={`px-2 py-1 text-xs rounded ${form.contract_months.includes(i + 1) ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-500 font-medium">Notes</label>
            <textarea value={form.notes} onChange={e => setForm(f => ({...f, notes: e.target.value}))}
              className="w-full px-3 py-2 border rounded-lg text-sm" rows={2} />
          </div>
        </div>
        <div className="flex gap-2 mt-4">
          <button onClick={handleSave} disabled={saving || !form.client_name}
            className="flex-1 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50">
            {saving ? 'Saving...' : 'Add Property'}
          </button>
          <button onClick={onClose} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">Cancel</button>
        </div>
      </div>
    </div>
  );
}

function AddExpenseModal({ businessId, onClose }: { businessId: string; onClose: () => void }) {
  const [form, setForm] = useState({ month: new Date().getMonth() + 1, year: 2026, category: 'equipment', amount: 0, description: '', recurring: false });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (form.amount <= 0) return;
    setSaving(true);
    await supabase.from('expenses').insert({ ...form, business_id: businessId });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl p-6 max-w-md w-full">
        <h3 className="text-lg font-bold mb-4">Add Expense</h3>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-500 font-medium">Category</label>
            <select value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}
              className="w-full px-3 py-2 border rounded-lg text-sm">
              {EXPENSE_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.icon} {c.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 font-medium">Amount ($)</label>
              <input type="number" value={form.amount || ''} onChange={e => setForm(f => ({...f, amount: Number(e.target.value)}))}
                className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-500 font-medium">Month</label>
              <select value={form.month} onChange={e => setForm(f => ({...f, month: Number(e.target.value)}))}
                className="w-full px-3 py-2 border rounded-lg text-sm">
                {MONTH_NAMES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-500 font-medium">Description</label>
            <input value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))}
              className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Equipment maintenance" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.recurring} onChange={e => setForm(f => ({...f, recurring: e.target.checked}))} />
            Recurring monthly expense
          </label>
        </div>
        <div className="flex gap-2 mt-4">
          <button onClick={handleSave} disabled={saving || form.amount <= 0}
            className="flex-1 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50">
            {saving ? 'Saving...' : 'Add Expense'}
          </button>
          <button onClick={onClose} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">Cancel</button>
        </div>
      </div>
    </div>
  );
}

function SetupModal({ business, onClose }: { business: Business; onClose: () => void }) {
  const [form, setForm] = useState({ name: business.name, location: business.location || '', hourly_rate: business.hourly_rate, monthly_overhead: business.monthly_overhead });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await supabase.from('businesses').update(form).eq('id', business.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl p-6 max-w-md w-full">
        <h3 className="text-lg font-bold mb-4">⚙️ Business Settings</h3>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-500 font-medium">Business Name</label>
            <input value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))}
              className="w-full px-3 py-2 border rounded-lg text-sm" />
          </div>
          <div>
            <label className="text-xs text-gray-500 font-medium">Location</label>
            <input value={form.location} onChange={e => setForm(f => ({...f, location: e.target.value}))}
              className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Denver, CO" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 font-medium">Target Hourly Rate ($)</label>
              <input type="number" value={form.hourly_rate} onChange={e => setForm(f => ({...f, hourly_rate: Number(e.target.value)}))}
                className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-500 font-medium">Monthly Overhead ($)</label>
              <input type="number" value={form.monthly_overhead} onChange={e => setForm(f => ({...f, monthly_overhead: Number(e.target.value)}))}
                className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
          </div>
        </div>
        <div className="flex gap-2 mt-4">
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50">
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
          <button onClick={onClose} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">Close</button>
        </div>
      </div>
    </div>
  );
}

// ─── Main App with Landing Page ───
export default function Page() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [showApp, setShowApp] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) { setUser(data.user); setShowApp(true); }
      setChecking(false);
    });
  }, []);

  if (checking) return <div className="min-h-screen bg-gray-50 flex items-center justify-center"><div className="text-xl">🌿</div></div>;
  if (showApp && user) return <Dashboard user={user} />;
  if (showApp) return <AuthGate onAuth={(u) => { setUser(u); }} />;

  // Landing page
  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="bg-gradient-to-br from-green-50 via-emerald-50 to-white pt-16 pb-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="text-6xl mb-6">🌿</div>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Know your cash flow<br />
            <span className="text-green-600">6 months ahead.</span>
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            Seasonal revenue intelligence for landscaping businesses. Stop guessing when winter cash flow dips will hit.
            Know which services make you money and which clients are at risk.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button onClick={() => setShowApp(true)} className="px-8 py-3 bg-green-600 text-white font-semibold rounded-xl text-lg hover:bg-green-700 transition shadow-lg">
              Start Free →
            </button>
            <p className="text-sm text-gray-500">Free for 5 properties · No credit card required</p>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-10">The Seasonal Cash Flow Crisis</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
              <div className="text-3xl mb-3">📉</div>
              <div className="text-2xl font-bold text-red-700 mb-2">80%</div>
              <p className="text-sm text-red-700">of landscaping revenue comes in just 6 months. The other 6? Cash crisis.</p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
              <div className="text-3xl mb-3">💸</div>
              <div className="text-2xl font-bold text-red-700 mb-2">$15K→$80K</div>
              <p className="text-sm text-red-700">Monthly revenue swings from January to peak season. Most landscapers have zero forecast.</p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
              <div className="text-3xl mb-3">❌</div>
              <div className="text-2xl font-bold text-red-700 mb-2">82%</div>
              <p className="text-sm text-red-700">of small businesses fail due to cash flow problems. Not demand. Not competition. Cash flow.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Intelligence Layers */}
      <section className="py-16 px-4 bg-gray-50">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-3">6 Intelligence Layers</h2>
          <p className="text-center text-gray-600 mb-10">Not just a dashboard. Real analysis that tells you what to do.</p>
          <div className="grid md:grid-cols-2 gap-4">
            {[
              { icon: '📈', title: 'Seasonal Cash Flow Forecast', desc: '12-month projection based on your actual contracts. See exactly which months you\'ll be short — and by how much.' },
              { icon: '💰', title: 'Service Profitability Matrix', desc: 'BCG-style classification: which services are Stars (invest more), Workhorses (optimize), Puzzles (market harder), or Dogs (drop).' },
              { icon: '💲', title: 'Property Pricing Intelligence', desc: 'Per-property price analysis based on lot size and service type. Find every underpriced account and see exactly how much you\'re leaving on the table.' },
              { icon: '⚠️', title: 'Client Retention Radar', desc: 'Risk scores for every client based on payment history, service frequency, and engagement signals. Know who\'s about to leave before they do.' },
              { icon: '🔍', title: 'Cash Flow Gap Detector', desc: 'Identifies gap months, calculates reserve needed, and recommends specific actions: add snow removal, offer annual contracts, or build a winter reserve.' },
              { icon: '🎯', title: 'Revenue Concentration Risk', desc: 'How dependent are you on your top client? If they cancel, what happens? Diversification grading (A-F) with specific recommendations.' },
            ].map((l, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-200 p-5">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{l.icon}</span>
                  <div>
                    <h3 className="font-bold text-gray-900">{l.title}</h3>
                    <p className="text-sm text-gray-600 mt-1">{l.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Competitors */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-8">Stop Overpaying for Software You Don&apos;t Need</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-gray-200">
                  <th className="text-left py-3">Feature</th>
                  <th className="text-center py-3 text-green-700 font-bold">LawnIQ<br/><span className="text-green-600 text-xs">$19/mo</span></th>
                  <th className="text-center py-3 text-gray-500">Jobber<br/><span className="text-xs">$69/mo</span></th>
                  <th className="text-center py-3 text-gray-500">ServiceTitan<br/><span className="text-xs">$250+/mo</span></th>
                  <th className="text-center py-3 text-gray-500">Spreadsheets<br/><span className="text-xs">Free</span></th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Seasonal Cash Flow Forecast', true, false, false, false],
                  ['Service Profitability Matrix', true, false, true, false],
                  ['Property Pricing Intelligence', true, false, false, false],
                  ['Client Retention Radar', true, false, true, false],
                  ['Revenue Concentration Analysis', true, false, false, false],
                  ['Print-Ready Reports', true, true, true, false],
                  ['Under $50/month', true, false, false, true],
                ].map(([feature, ...vals], i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className="py-2 font-medium">{feature as string}</td>
                    {(vals as boolean[]).map((v, j) => (
                      <td key={j} className="text-center py-2">{v ? '✅' : '❌'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-16 px-4 bg-gray-50">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-3">Simple Pricing</h2>
          <p className="text-center text-gray-600 mb-10">One caught pricing mistake pays for years of LawnIQ.</p>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="font-bold text-lg">Starter</h3>
              <div className="text-3xl font-bold mt-2">Free</div>
              <p className="text-sm text-gray-500 mt-1">5 properties</p>
              <ul className="mt-4 space-y-2 text-sm text-gray-600">
                <li>✅ Seasonal forecast</li>
                <li>✅ Service profitability</li>
                <li>✅ Basic intelligence</li>
                <li>❌ Print reports</li>
              </ul>
            </div>
            <div className="bg-white rounded-xl border-2 border-green-500 p-6 relative">
              <div className="absolute -top-3 right-4 bg-green-600 text-white text-xs font-bold px-3 py-1 rounded-full">POPULAR</div>
              <h3 className="font-bold text-lg">Pro</h3>
              <div className="text-3xl font-bold mt-2">$19<span className="text-lg font-normal text-gray-500">/mo</span></div>
              <p className="text-sm text-gray-500 mt-1">Unlimited properties</p>
              <ul className="mt-4 space-y-2 text-sm text-gray-600">
                <li>✅ Everything in Starter</li>
                <li>✅ Pricing intelligence</li>
                <li>✅ Retention radar</li>
                <li>✅ Print-ready reports</li>
                <li>✅ Concentration analysis</li>
              </ul>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="font-bold text-lg">Business</h3>
              <div className="text-3xl font-bold mt-2">$39<span className="text-lg font-normal text-gray-500">/mo</span></div>
              <p className="text-sm text-gray-500 mt-1">Multi-crew operations</p>
              <ul className="mt-4 space-y-2 text-sm text-gray-600">
                <li>✅ Everything in Pro</li>
                <li>✅ Multiple crew tracking</li>
                <li>✅ White-label reports</li>
                <li>✅ Priority support</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ROI */}
      <section className="py-16 px-4 bg-green-600 text-white">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">The Math is Simple</h2>
          <div className="grid grid-cols-3 gap-6 mb-6">
            <div>
              <div className="text-3xl font-bold">$19/mo</div>
              <div className="text-green-200 text-sm">LawnIQ cost</div>
            </div>
            <div>
              <div className="text-3xl font-bold">1 property</div>
              <div className="text-green-200 text-sm">Correctly priced</div>
            </div>
            <div>
              <div className="text-3xl font-bold">$500+/yr</div>
              <div className="text-green-200 text-sm">Recovered revenue</div>
            </div>
          </div>
          <p className="text-green-100 mb-6">If LawnIQ helps you properly price just ONE underpriced property, it pays for itself 2x over. Most landscapers find 3-5 underpriced accounts in the first week.</p>
          <button onClick={() => setShowApp(true)} className="px-8 py-3 bg-white text-green-700 font-bold rounded-xl text-lg hover:bg-green-50 transition">
            Find Your Underpriced Properties →
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 bg-gray-900 text-gray-400 text-center text-sm">
        <p>🌿 LawnIQ — Seasonal Revenue Intelligence for Landscaping Businesses</p>
        <p className="mt-1">Built by <a href="https://henry-the-great.com" className="text-green-400 hover:underline">Henry the Great</a></p>
      </footer>
    </div>
  );
}
