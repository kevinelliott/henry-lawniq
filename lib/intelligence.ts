// LawnIQ Intelligence Engine — Seasonal Revenue Intelligence for Landscaping

export interface Property {
  id: string;
  business_id: string;
  client_name: string;
  address: string;
  lot_size_sqft: number;
  service_type: string;
  frequency: string;
  price_per_visit: number;
  contract_months: number[];
  status: string;
  notes: string;
  created_at: string;
}

export interface ServiceLog {
  id: string;
  property_id: string;
  business_id: string;
  service_date: string;
  service_type: string;
  hours_spent: number;
  material_cost: number;
  amount_charged: number;
  paid: boolean;
  notes: string;
}

export interface Expense {
  id: string;
  business_id: string;
  month: number;
  year: number;
  category: string;
  amount: number;
  description: string;
  recurring: boolean;
}

export interface Business {
  id: string;
  user_id: string;
  name: string;
  location: string;
  services_offered: string[];
  hourly_rate: number;
  monthly_overhead: number;
  created_at: string;
}

// Service type metadata
export const SERVICE_TYPES: Record<string, { label: string; icon: string; seasonMonths: number[]; avgPricePerSqft: number; description: string }> = {
  mowing: { label: 'Lawn Mowing', icon: '🌿', seasonMonths: [3,4,5,6,7,8,9,10], avgPricePerSqft: 0.006, description: 'Regular lawn cutting and edging' },
  landscaping: { label: 'Landscaping', icon: '🌺', seasonMonths: [3,4,5,6,7,8,9,10,11], avgPricePerSqft: 0.025, description: 'Garden design, planting, mulching' },
  snow_removal: { label: 'Snow Removal', icon: '❄️', seasonMonths: [11,12,1,2,3], avgPricePerSqft: 0.008, description: 'Plowing, shoveling, salting' },
  irrigation: { label: 'Irrigation', icon: '💧', seasonMonths: [3,4,5,6,7,8,9], avgPricePerSqft: 0.012, description: 'Sprinkler install, repair, winterizing' },
  hardscaping: { label: 'Hardscaping', icon: '🧱', seasonMonths: [4,5,6,7,8,9,10], avgPricePerSqft: 0.045, description: 'Patios, walkways, retaining walls' },
  tree_care: { label: 'Tree Care', icon: '🌳', seasonMonths: [1,2,3,4,5,6,7,8,9,10,11,12], avgPricePerSqft: 0.015, description: 'Trimming, removal, health assessment' },
  fertilizing: { label: 'Fertilizing/Treatment', icon: '🧪', seasonMonths: [3,4,5,6,7,8,9,10], avgPricePerSqft: 0.004, description: 'Lawn treatment, weed control, aeration' },
  cleanup: { label: 'Seasonal Cleanup', icon: '🍂', seasonMonths: [3,4,10,11], avgPricePerSqft: 0.005, description: 'Spring/fall cleanups, leaf removal' },
};

export const EXPENSE_CATEGORIES = [
  { value: 'equipment', label: 'Equipment', icon: '🔧' },
  { value: 'fuel', label: 'Fuel', icon: '⛽' },
  { value: 'insurance', label: 'Insurance', icon: '🛡️' },
  { value: 'marketing', label: 'Marketing', icon: '📢' },
  { value: 'labor', label: 'Labor', icon: '👷' },
  { value: 'supplies', label: 'Supplies', icon: '📦' },
  { value: 'vehicle', label: 'Vehicle', icon: '🚛' },
  { value: 'other', label: 'Other', icon: '📋' },
];

const FREQUENCY_MULTIPLIERS: Record<string, number> = {
  weekly: 4.33,
  biweekly: 2.17,
  monthly: 1,
  seasonal: 0.5,
  one_time: 0.25,
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ─── Intelligence Layer 1: Seasonal Cash Flow Forecast ───

export interface MonthlyForecast {
  month: number;
  monthName: string;
  projectedRevenue: number;
  projectedExpenses: number;
  netCashFlow: number;
  activeProperties: number;
  isGapMonth: boolean; // net cash flow negative
}

export function calculateSeasonalForecast(properties: Property[], expenses: Expense[], monthlyOverhead: number): MonthlyForecast[] {
  const forecast: MonthlyForecast[] = [];
  
  for (let m = 1; m <= 12; m++) {
    const activeProps = properties.filter(p => p.status === 'active' && p.contract_months.includes(m));
    const revenue = activeProps.reduce((sum, p) => {
      const freq = FREQUENCY_MULTIPLIERS[p.frequency] || 1;
      return sum + (p.price_per_visit * freq);
    }, 0);
    
    const monthExpenses = expenses.filter(e => e.month === m || e.recurring).reduce((sum, e) => sum + e.amount, 0);
    const totalExpenses = monthExpenses + monthlyOverhead;
    
    forecast.push({
      month: m,
      monthName: MONTH_NAMES[m - 1],
      projectedRevenue: Math.round(revenue),
      projectedExpenses: Math.round(totalExpenses),
      netCashFlow: Math.round(revenue - totalExpenses),
      activeProperties: activeProps.length,
      isGapMonth: revenue - totalExpenses < 0,
    });
  }
  
  return forecast;
}

// ─── Intelligence Layer 2: Service Profitability Matrix ───

export interface ServiceProfit {
  serviceType: string;
  label: string;
  icon: string;
  totalRevenue: number;
  totalHours: number;
  totalMaterialCost: number;
  netProfit: number;
  effectiveHourlyRate: number;
  propertyCount: number;
  profitMargin: number;
  classification: 'star' | 'workhorse' | 'puzzle' | 'dog';
}

export function calculateServiceProfitability(properties: Property[], logs: ServiceLog[], hourlyRate: number): ServiceProfit[] {
  const serviceMap: Record<string, { revenue: number; hours: number; materials: number; count: number }> = {};
  
  // Aggregate from logs if available
  for (const log of logs) {
    if (!serviceMap[log.service_type]) {
      serviceMap[log.service_type] = { revenue: 0, hours: 0, materials: 0, count: 0 };
    }
    serviceMap[log.service_type].revenue += log.amount_charged;
    serviceMap[log.service_type].hours += log.hours_spent;
    serviceMap[log.service_type].materials += log.material_cost;
  }
  
  // If no logs, estimate from properties
  if (logs.length === 0) {
    for (const prop of properties.filter(p => p.status === 'active')) {
      if (!serviceMap[prop.service_type]) {
        serviceMap[prop.service_type] = { revenue: 0, hours: 0, materials: 0, count: 0 };
      }
      const freq = FREQUENCY_MULTIPLIERS[prop.frequency] || 1;
      const monthlyRevenue = prop.price_per_visit * freq;
      const annualRevenue = monthlyRevenue * prop.contract_months.length;
      const estimatedHours = annualRevenue / (hourlyRate || 50);
      serviceMap[prop.service_type].revenue += annualRevenue;
      serviceMap[prop.service_type].hours += estimatedHours;
      serviceMap[prop.service_type].materials += annualRevenue * 0.15; // estimate 15% materials
      serviceMap[prop.service_type].count += 1;
    }
  }
  
  const avgRevenue = Object.values(serviceMap).reduce((s, v) => s + v.revenue, 0) / Math.max(Object.keys(serviceMap).length, 1);
  const avgMargin = 0.4; // 40% baseline
  
  return Object.entries(serviceMap).map(([type, data]) => {
    const netProfit = data.revenue - data.materials - (data.hours * (hourlyRate || 50));
    const profitMargin = data.revenue > 0 ? netProfit / data.revenue : 0;
    const effectiveRate = data.hours > 0 ? netProfit / data.hours : 0;
    
    // BCG matrix classification
    const highPopularity = data.revenue >= avgRevenue;
    const highMargin = profitMargin >= avgMargin;
    let classification: 'star' | 'workhorse' | 'puzzle' | 'dog';
    if (highPopularity && highMargin) classification = 'star';
    else if (highPopularity && !highMargin) classification = 'workhorse';
    else if (!highPopularity && highMargin) classification = 'puzzle';
    else classification = 'dog';
    
    const meta = SERVICE_TYPES[type] || { label: type, icon: '🌿' };
    
    return {
      serviceType: type,
      label: meta.label,
      icon: meta.icon,
      totalRevenue: Math.round(data.revenue),
      totalHours: Math.round(data.hours * 10) / 10,
      totalMaterialCost: Math.round(data.materials),
      netProfit: Math.round(netProfit),
      effectiveHourlyRate: Math.round(effectiveRate),
      propertyCount: data.count || properties.filter(p => p.service_type === type).length,
      profitMargin: Math.round(profitMargin * 100),
      classification,
    };
  }).sort((a, b) => b.totalRevenue - a.totalRevenue);
}

// ─── Intelligence Layer 3: Property Pricing Intelligence ───

export interface PricingInsight {
  propertyId: string;
  clientName: string;
  currentPrice: number;
  suggestedPrice: number;
  priceDelta: number;
  priceDeltaPct: number;
  isUnderpriced: boolean;
  reasoning: string;
}

export function calculatePricingIntelligence(properties: Property[]): PricingInsight[] {
  return properties.filter(p => p.status === 'active' && p.lot_size_sqft > 0).map(prop => {
    const meta = SERVICE_TYPES[prop.service_type];
    if (!meta) return null;
    
    const suggestedPerVisit = prop.lot_size_sqft * meta.avgPricePerSqft;
    const adjustedSuggested = Math.max(suggestedPerVisit, 35); // minimum $35
    const delta = adjustedSuggested - prop.price_per_visit;
    const deltaPct = prop.price_per_visit > 0 ? (delta / prop.price_per_visit) * 100 : 0;
    
    let reasoning = '';
    if (deltaPct > 20) reasoning = `Underpriced by ${Math.round(deltaPct)}%. ${prop.lot_size_sqft.toLocaleString()} sqft at market rate = $${Math.round(adjustedSuggested)}/visit.`;
    else if (deltaPct < -20) reasoning = `Premium pricing — ${Math.round(Math.abs(deltaPct))}% above market rate. Great if justified by quality/service.`;
    else reasoning = `Within market range for ${prop.lot_size_sqft.toLocaleString()} sqft ${meta.label.toLowerCase()}.`;
    
    return {
      propertyId: prop.id,
      clientName: prop.client_name,
      currentPrice: prop.price_per_visit,
      suggestedPrice: Math.round(adjustedSuggested),
      priceDelta: Math.round(delta),
      priceDeltaPct: Math.round(deltaPct),
      isUnderpriced: deltaPct > 15,
      reasoning,
    };
  }).filter(Boolean) as PricingInsight[];
}

// ─── Intelligence Layer 4: Client Retention Radar ───

export interface RetentionRisk {
  propertyId: string;
  clientName: string;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskScore: number; // 0-100 (100 = most at risk)
  riskFactors: string[];
  recommendation: string;
  monthlyRevenue: number;
}

export function calculateRetentionRisk(properties: Property[], logs: ServiceLog[]): RetentionRisk[] {
  const now = new Date();
  
  return properties.filter(p => p.status !== 'cancelled').map(prop => {
    const propLogs = logs.filter(l => l.property_id === prop.id);
    const factors: string[] = [];
    let riskScore = 0;
    
    // Factor 1: No recent service activity
    if (propLogs.length > 0) {
      const lastLog = propLogs.sort((a, b) => new Date(b.service_date).getTime() - new Date(a.service_date).getTime())[0];
      const daysSinceService = Math.floor((now.getTime() - new Date(lastLog.service_date).getTime()) / 86400000);
      if (daysSinceService > 60) {
        riskScore += 30;
        factors.push(`No service in ${daysSinceService} days`);
      } else if (daysSinceService > 30) {
        riskScore += 15;
        factors.push(`Last service ${daysSinceService} days ago`);
      }
    } else {
      // No logs at all — check if contract should be active this month
      const currentMonth = now.getMonth() + 1;
      if (prop.contract_months.includes(currentMonth)) {
        riskScore += 20;
        factors.push('No service logs recorded');
      }
    }
    
    // Factor 2: Short contract period
    if (prop.contract_months.length <= 3) {
      riskScore += 15;
      factors.push(`Only ${prop.contract_months.length}-month contract`);
    }
    
    // Factor 3: Low frequency
    if (prop.frequency === 'monthly' || prop.frequency === 'seasonal') {
      riskScore += 10;
      factors.push(`${prop.frequency} service — low engagement`);
    }
    
    // Factor 4: Status already at-risk
    if (prop.status === 'at_risk') {
      riskScore += 25;
      factors.push('Flagged as at-risk');
    }
    
    // Factor 5: Unpaid invoices
    const unpaid = propLogs.filter(l => !l.paid);
    if (unpaid.length >= 2) {
      riskScore += 20;
      factors.push(`${unpaid.length} unpaid invoices`);
    }
    
    riskScore = Math.min(riskScore, 100);
    
    const freq = FREQUENCY_MULTIPLIERS[prop.frequency] || 1;
    const monthlyRevenue = prop.price_per_visit * freq;
    
    let riskLevel: 'low' | 'medium' | 'high' | 'critical';
    if (riskScore >= 60) riskLevel = 'critical';
    else if (riskScore >= 40) riskLevel = 'high';
    else if (riskScore >= 20) riskLevel = 'medium';
    else riskLevel = 'low';
    
    let recommendation = '';
    if (riskLevel === 'critical') recommendation = 'Immediate outreach needed. Call the client today — offer a discount or service upgrade to retain.';
    else if (riskLevel === 'high') recommendation = 'Schedule a check-in call. Discuss extending contract or adding seasonal services.';
    else if (riskLevel === 'medium') recommendation = 'Monitor closely. Send a quality follow-up after next visit.';
    else recommendation = 'Client is stable. Keep delivering great service.';
    
    return {
      propertyId: prop.id,
      clientName: prop.client_name,
      riskLevel,
      riskScore,
      riskFactors: factors,
      recommendation,
      monthlyRevenue: Math.round(monthlyRevenue),
    };
  }).sort((a, b) => b.riskScore - a.riskScore);
}

// ─── Intelligence Layer 5: Cash Flow Gap Detector ───

export interface CashFlowGap {
  gapMonths: string[];
  totalGapAmount: number;
  longestGapStreak: number;
  reserveNeeded: number;
  suggestedAction: string;
  winterRevenuePercentage: number;
}

export function calculateCashFlowGaps(forecast: MonthlyForecast[]): CashFlowGap {
  const gapMonths = forecast.filter(f => f.isGapMonth).map(f => f.monthName);
  const totalGapAmount = forecast.filter(f => f.isGapMonth).reduce((sum, f) => sum + Math.abs(f.netCashFlow), 0);
  
  // Calculate longest consecutive gap streak
  let maxStreak = 0, currentStreak = 0;
  for (const f of forecast) {
    if (f.isGapMonth) { currentStreak++; maxStreak = Math.max(maxStreak, currentStreak); }
    else { currentStreak = 0; }
  }
  
  // Winter (Nov-Feb) vs total revenue
  const winterRevenue = forecast.filter(f => [11, 12, 1, 2].includes(f.month)).reduce((s, f) => s + f.projectedRevenue, 0);
  const totalRevenue = forecast.reduce((s, f) => s + f.projectedRevenue, 0);
  const winterPct = totalRevenue > 0 ? Math.round((winterRevenue / totalRevenue) * 100) : 0;
  
  const reserveNeeded = Math.round(totalGapAmount * 1.2); // 20% buffer
  
  let action = '';
  if (gapMonths.length === 0) action = 'No cash flow gaps projected. Healthy seasonal balance.';
  else if (gapMonths.length <= 2) action = `Build a reserve of $${reserveNeeded.toLocaleString()} to cover ${gapMonths.join(' and ')}. Consider adding snow removal or holiday lighting.`;
  else if (gapMonths.length <= 4) action = `Critical: ${gapMonths.length} months of negative cash flow. Add off-season services (snow, holiday lights, indoor plant care) or implement annual contracts with equal monthly payments.`;
  else action = `Severe seasonal dependency. Restructure to annual flat-rate contracts: total annual revenue ÷ 12 = equal monthly payments. This eliminates cash flow gaps entirely.`;
  
  return {
    gapMonths,
    totalGapAmount: Math.round(totalGapAmount),
    longestGapStreak: maxStreak,
    reserveNeeded,
    suggestedAction: action,
    winterRevenuePercentage: winterPct,
  };
}

// ─── Intelligence Layer 6: Revenue Concentration Risk ───

export interface ConcentrationRisk {
  topClientRevenue: number;
  topClientName: string;
  topClientPct: number;
  top3Revenue: number;
  top3Pct: number;
  diversificationGrade: 'A' | 'B' | 'C' | 'D' | 'F';
  recommendation: string;
}

export function calculateConcentrationRisk(properties: Property[]): ConcentrationRisk {
  const activeProps = properties.filter(p => p.status === 'active');
  const revenueByClient = activeProps.map(p => {
    const freq = FREQUENCY_MULTIPLIERS[p.frequency] || 1;
    return { name: p.client_name, annual: p.price_per_visit * freq * p.contract_months.length };
  }).sort((a, b) => b.annual - a.annual);
  
  const totalRevenue = revenueByClient.reduce((s, c) => s + c.annual, 0);
  const topClient = revenueByClient[0] || { name: 'N/A', annual: 0 };
  const top3Revenue = revenueByClient.slice(0, 3).reduce((s, c) => s + c.annual, 0);
  
  const topPct = totalRevenue > 0 ? Math.round((topClient.annual / totalRevenue) * 100) : 0;
  const top3Pct = totalRevenue > 0 ? Math.round((top3Revenue / totalRevenue) * 100) : 0;
  
  let grade: 'A' | 'B' | 'C' | 'D' | 'F';
  if (topPct <= 10 && top3Pct <= 25) grade = 'A';
  else if (topPct <= 20 && top3Pct <= 40) grade = 'B';
  else if (topPct <= 30 && top3Pct <= 55) grade = 'C';
  else if (topPct <= 40 && top3Pct <= 70) grade = 'D';
  else grade = 'F';
  
  let rec = '';
  if (grade === 'A') rec = 'Excellent diversification. No single client represents outsized risk.';
  else if (grade === 'B') rec = 'Good spread. Keep adding new clients to maintain balance.';
  else if (grade === 'C') rec = `${topClient.name} accounts for ${topPct}% of revenue. Losing them would hurt. Actively seek 3-5 new clients.`;
  else rec = `DANGER: ${topClient.name} = ${topPct}% of your revenue. If they cancel, you lose $${Math.round(topClient.annual).toLocaleString()}/year. Diversify immediately.`;
  
  return {
    topClientRevenue: Math.round(topClient.annual),
    topClientName: topClient.name,
    topClientPct: topPct,
    top3Revenue: Math.round(top3Revenue),
    top3Pct,
    diversificationGrade: grade,
    recommendation: rec,
  };
}

// ─── Overall Business Health Score ───

export interface BusinessHealthScore {
  score: number; // 0-100
  grade: string; // A-F
  factors: { name: string; score: number; maxScore: number; status: 'good' | 'warning' | 'danger' }[];
}

export function calculateBusinessHealth(
  forecast: MonthlyForecast[],
  profitability: ServiceProfit[],
  retention: RetentionRisk[],
  concentration: ConcentrationRisk,
  gaps: CashFlowGap
): BusinessHealthScore {
  const factors: BusinessHealthScore['factors'] = [];
  
  // Factor 1: Seasonal balance (25 pts)
  const gapPenalty = Math.min(gaps.gapMonths.length * 5, 25);
  const seasonScore = 25 - gapPenalty;
  factors.push({ name: 'Seasonal Balance', score: seasonScore, maxScore: 25, status: seasonScore >= 18 ? 'good' : seasonScore >= 10 ? 'warning' : 'danger' });
  
  // Factor 2: Service profitability (25 pts)
  const avgMargin = profitability.length > 0 ? profitability.reduce((s, p) => s + p.profitMargin, 0) / profitability.length : 0;
  const profitScore = Math.min(Math.round(avgMargin * 0.5), 25);
  factors.push({ name: 'Service Profitability', score: profitScore, maxScore: 25, status: profitScore >= 18 ? 'good' : profitScore >= 10 ? 'warning' : 'danger' });
  
  // Factor 3: Client retention (25 pts)
  const highRiskClients = retention.filter(r => r.riskLevel === 'critical' || r.riskLevel === 'high').length;
  const retentionScore = Math.max(25 - highRiskClients * 5, 0);
  factors.push({ name: 'Client Retention', score: retentionScore, maxScore: 25, status: retentionScore >= 18 ? 'good' : retentionScore >= 10 ? 'warning' : 'danger' });
  
  // Factor 4: Revenue diversification (25 pts)
  const divScores: Record<string, number> = { A: 25, B: 20, C: 15, D: 8, F: 0 };
  const divScore = divScores[concentration.diversificationGrade] || 0;
  factors.push({ name: 'Revenue Diversification', score: divScore, maxScore: 25, status: divScore >= 18 ? 'good' : divScore >= 10 ? 'warning' : 'danger' });
  
  const totalScore = factors.reduce((s, f) => s + f.score, 0);
  let grade: string;
  if (totalScore >= 85) grade = 'A';
  else if (totalScore >= 70) grade = 'B';
  else if (totalScore >= 55) grade = 'C';
  else if (totalScore >= 40) grade = 'D';
  else grade = 'F';
  
  return { score: totalScore, grade, factors };
}

// ─── Sample Data ───

export function generateSampleData(): { properties: Property[]; logs: ServiceLog[]; expenses: Expense[] } {
  const bid = 'sample-biz';
  const properties: Property[] = [
    { id: '1', business_id: bid, client_name: 'Johnson Residence', address: '142 Oak Lane', lot_size_sqft: 8500, service_type: 'mowing', frequency: 'weekly', price_per_visit: 45, contract_months: [3,4,5,6,7,8,9,10], status: 'active', notes: '', created_at: '' },
    { id: '2', business_id: bid, client_name: 'Oakwood Office Park', address: '500 Business Blvd', lot_size_sqft: 42000, service_type: 'mowing', frequency: 'weekly', price_per_visit: 225, contract_months: [3,4,5,6,7,8,9,10], status: 'active', notes: 'Commercial account', created_at: '' },
    { id: '3', business_id: bid, client_name: 'Martinez Family', address: '89 Elm Street', lot_size_sqft: 6200, service_type: 'landscaping', frequency: 'monthly', price_per_visit: 350, contract_months: [4,5,6,7,8,9], status: 'active', notes: '', created_at: '' },
    { id: '4', business_id: bid, client_name: 'Sunrise HOA', address: '1 Community Dr', lot_size_sqft: 85000, service_type: 'mowing', frequency: 'weekly', price_per_visit: 450, contract_months: [3,4,5,6,7,8,9,10,11], status: 'active', notes: 'HOA contract - 2yr renewal', created_at: '' },
    { id: '5', business_id: bid, client_name: 'Green Valley Church', address: '77 Chapel Rd', lot_size_sqft: 18000, service_type: 'mowing', frequency: 'biweekly', price_per_visit: 110, contract_months: [4,5,6,7,8,9,10], status: 'active', notes: '', created_at: '' },
    { id: '6', business_id: bid, client_name: 'Thompson Estate', address: '3 Hilltop Ct', lot_size_sqft: 32000, service_type: 'hardscaping', frequency: 'one_time', price_per_visit: 8500, contract_months: [5,6], status: 'active', notes: 'Patio + retaining wall project', created_at: '' },
    { id: '7', business_id: bid, client_name: 'Patel Residence', address: '55 Maple Ave', lot_size_sqft: 5800, service_type: 'fertilizing', frequency: 'monthly', price_per_visit: 65, contract_months: [4,5,6,7,8,9], status: 'active', notes: '', created_at: '' },
    { id: '8', business_id: bid, client_name: 'Johnson Residence', address: '142 Oak Lane', lot_size_sqft: 8500, service_type: 'snow_removal', frequency: 'seasonal', price_per_visit: 75, contract_months: [11,12,1,2,3], status: 'active', notes: 'Per-event pricing', created_at: '' },
    { id: '9', business_id: bid, client_name: 'Sunrise HOA', address: '1 Community Dr', lot_size_sqft: 85000, service_type: 'snow_removal', frequency: 'monthly', price_per_visit: 1200, contract_months: [11,12,1,2,3], status: 'active', notes: 'HOA snow contract', created_at: '' },
    { id: '10', business_id: bid, client_name: 'Davis Residence', address: '210 Pine St', lot_size_sqft: 7000, service_type: 'mowing', frequency: 'weekly', price_per_visit: 40, contract_months: [4,5,6,7,8,9], status: 'at_risk', notes: 'Late payments, complained about edging', created_at: '' },
    { id: '11', business_id: bid, client_name: 'Riverside Dental', address: '333 River Rd', lot_size_sqft: 15000, service_type: 'landscaping', frequency: 'biweekly', price_per_visit: 180, contract_months: [3,4,5,6,7,8,9,10,11], status: 'active', notes: 'Commercial - keep pristine', created_at: '' },
    { id: '12', business_id: bid, client_name: 'Chen Residence', address: '88 Birch Lane', lot_size_sqft: 4200, service_type: 'cleanup', frequency: 'seasonal', price_per_visit: 250, contract_months: [3,4,10,11], status: 'active', notes: 'Spring + fall cleanup only', created_at: '' },
  ];
  
  const expenses: Expense[] = [
    { id: 'e1', business_id: bid, month: 1, year: 2026, category: 'insurance', amount: 450, description: 'Liability insurance', recurring: true },
    { id: 'e2', business_id: bid, month: 1, year: 2026, category: 'vehicle', amount: 650, description: 'Truck + trailer payment', recurring: true },
    { id: 'e3', business_id: bid, month: 1, year: 2026, category: 'equipment', amount: 200, description: 'Equipment maintenance reserve', recurring: true },
    { id: 'e4', business_id: bid, month: 3, year: 2026, category: 'equipment', amount: 1200, description: 'Spring equipment tuneup', recurring: false },
    { id: 'e5', business_id: bid, month: 5, year: 2026, category: 'marketing', amount: 500, description: 'Door hangers + yard signs', recurring: false },
    { id: 'e6', business_id: bid, month: 6, year: 2026, category: 'labor', amount: 2400, description: 'Summer helper (part-time)', recurring: false },
    { id: 'e7', business_id: bid, month: 7, year: 2026, category: 'labor', amount: 2400, description: 'Summer helper (part-time)', recurring: false },
    { id: 'e8', business_id: bid, month: 8, year: 2026, category: 'labor', amount: 2400, description: 'Summer helper (part-time)', recurring: false },
    { id: 'e9', business_id: bid, month: 11, year: 2026, category: 'equipment', amount: 800, description: 'Snow plow blade replacement', recurring: false },
  ];
  
  return { properties, logs: [], expenses };
}

export { MONTH_NAMES };
