import type { GnbgaPortfolio } from "./client";
import type { Movement } from "./parse";

export type Owner = "employee" | "company";
export type MovementKind = "contribution" | "rebate" | "withdrawal" | "other";

export type ClassifiedMovement = Movement & { owner: Owner; kind: MovementKind };

export type SplitTotals = { employee: number; company: number; total: number };

export type YearSummary = {
  year: number;
  employee: number;
  company: number;
  total: number;
  rebates: number;
  endValue: number;
  growth: number;
};

export type DashboardData = {
  accountName: string;
  valuationDate: string;
  currentYear: number;
  value: SplitTotals;
  contributed: SplitTotals;
  contributedYtd: SplitTotals;
  contributedPrevYear: SplitTotals;
  rebates: SplitTotals;
  rebatesYtd: SplitTotals;
  withdrawals: number;
  gain: number;
  marketGain: number;
  returnPct: number;
  annualizedReturn: number | null;
  units: SplitTotals;
  unitValue: number;
  firstUnitValue: number;
  unitValueChangePct: number;
  avgCostPerUnit: number;
  firstDate: string;
  lastContributionDate: string | null;
  contributionMonths: number;
  avgMonthly: SplitTotals;
  lastMonth: SplitTotals & { month: string | null };
  yearly: YearSummary[];
  monthly: Array<{ month: string; employee: number; company: number }>;
  timeline: Array<{ date: string; value: number; invested: number; employee: number; company: number }>;
  unitValueHistory: Array<{ date: string; unitValue: number }>;
  forecastBasis: ForecastBasis;
  movements: ClassifiedMovement[];
};

/** Last-12-months averages used to project the PPR until retirement. */
export type ForecastBasis = {
  windowStart: string;
  windowEnd: string;
  avgMonthlyContribution: SplitTotals;
  avgMonthlyCommission: SplitTotals;
  /** Average price paid per unit by the contributions in the window. */
  avgUnitCost: number;
  /** Unit value change over the window, or null when there is no unit value from 12 months ago. */
  unitValueChange12m: number | null;
};

export const ownerOf = (fund: string): Owner => (/empresa/i.test(fund) ? "company" : "employee");

export function kindOf(operation: string): MovementKind {
  if (/retroc|comiss/i.test(operation)) return "rebate";
  if (/resgate|reembolso|venda|sa[ií]da/i.test(operation)) return "withdrawal";
  if (/subscri/i.test(operation)) return "contribution";
  return "other";
}

const round = (n: number) => Math.round(n * 100) / 100;
const split = (employee = 0, company = 0): SplitTotals => ({
  employee: round(employee),
  company: round(company),
  total: round(employee + company),
});

function sumBy(movements: ClassifiedMovement[], predicate: (m: ClassifiedMovement) => boolean) {
  let employee = 0;
  let company = 0;
  for (const m of movements) {
    if (!predicate(m)) continue;
    if (m.owner === "employee") employee += m.amount;
    else company += m.amount;
  }
  return split(employee, company);
}

function monthRange(from: string, to: string) {
  const months: string[] = [];
  let [y, m] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    months.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return months;
}

/** Money-weighted annual return (XIRR) via bisection. */
export function xirr(flows: Array<{ date: string; amount: number }>): number | null {
  if (flows.length < 2) return null;
  const t0 = new Date(flows[0].date).getTime();
  const years = flows.map((f) => (new Date(f.date).getTime() - t0) / (365.25 * 864e5));
  const npv = (r: number) => flows.reduce((acc, f, i) => acc + f.amount / Math.pow(1 + r, years[i]), 0);
  let lo = -0.99;
  let hi = 10;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

export function buildDashboard(
  rawMovements: Movement[],
  portfolios: GnbgaPortfolio[],
  today = new Date()
): DashboardData {
  const movements: ClassifiedMovement[] = rawMovements
    .map((m) => ({ ...m, owner: ownerOf(m.fund), kind: kindOf(m.operation) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const holdings = portfolios.flatMap((p) => p.holdings);
  const currentYear = today.getFullYear();
  const yearOf = (d: string) => Number(d.slice(0, 4));

  // Latest per-fund valuation from the export, used when the live holdings are unavailable.
  const lastByOwner: Record<Owner, ClassifiedMovement | undefined> = { employee: undefined, company: undefined };
  for (const m of movements) lastByOwner[m.owner] = m;

  const holdingValue = (owner: Owner) =>
    holdings.filter((h) => ownerOf(h.fundName) === owner).reduce((a, h) => a + h.value, 0);
  const holdingUnits = (owner: Owner) =>
    holdings.filter((h) => ownerOf(h.fundName) === owner).reduce((a, h) => a + h.units, 0);

  const value = holdings.length
    ? split(holdingValue("employee"), holdingValue("company"))
    : split(lastByOwner.employee?.valuation, lastByOwner.company?.valuation);
  const units = holdings.length
    ? split(holdingUnits("employee"), holdingUnits("company"))
    : split(lastByOwner.employee?.unitBalance, lastByOwner.company?.unitBalance);
  const lastMovement = movements.at(-1);
  const unitValue = holdings[0]?.unitValue ?? lastMovement?.unitValue ?? 0;
  const valuationDate = holdings[0]?.valuationDate ?? lastMovement?.date ?? today.toISOString().slice(0, 10);

  const contributed = sumBy(movements, (m) => m.kind === "contribution");
  const contributedYtd = sumBy(movements, (m) => m.kind === "contribution" && yearOf(m.date) === currentYear);
  const contributedPrevYear = sumBy(movements, (m) => m.kind === "contribution" && yearOf(m.date) === currentYear - 1);
  const rebates = sumBy(movements, (m) => m.kind === "rebate");
  const rebatesYtd = sumBy(movements, (m) => m.kind === "rebate" && yearOf(m.date) === currentYear);
  const withdrawals = sumBy(movements, (m) => m.kind === "withdrawal").total;

  const netInvested = contributed.total - withdrawals;
  const gain = round(value.total - netInvested);
  const marketGain = round(gain - rebates.total);
  const returnPct = netInvested > 0 ? gain / netInvested : 0;

  const contributionMovements = movements.filter((m) => m.kind === "contribution");
  const contributedUnits = contributionMovements.reduce((a, m) => a + m.units, 0);
  const avgCostPerUnit = contributedUnits ? contributed.total / contributedUnits : 0;
  const firstUnitValue = movements[0]?.unitValue ?? unitValue;

  // Monthly contributions (gap months are filled with zeros so the bar chart stays continuous).
  const monthlyMap = new Map<string, { employee: number; company: number }>();
  for (const m of contributionMovements) {
    const key = m.date.slice(0, 7);
    const entry = monthlyMap.get(key) ?? { employee: 0, company: 0 };
    entry[m.owner] += m.amount;
    monthlyMap.set(key, entry);
  }
  const monthKeys = [...monthlyMap.keys()].sort();
  const monthly = monthKeys.length
    ? monthRange(monthKeys[0], monthKeys.at(-1)!).map((month) => {
        const e = monthlyMap.get(month) ?? { employee: 0, company: 0 };
        return { month, employee: round(e.employee), company: round(e.company) };
      })
    : [];
  const contributionMonths = monthlyMap.size;
  const avgMonthly = contributionMonths
    ? split(contributed.employee / contributionMonths, contributed.company / contributionMonths)
    : split();
  const lastMonthKey = monthKeys.at(-1) ?? null;
  const lastMonthEntry = lastMonthKey ? monthlyMap.get(lastMonthKey)! : { employee: 0, company: 0 };

  // Value vs invested timeline, one point per movement date.
  const timeline: DashboardData["timeline"] = [];
  const unitValueHistory: DashboardData["unitValueHistory"] = [];
  const running: Record<Owner, number> = { employee: 0, company: 0 };
  let invested = 0;
  for (let i = 0; i < movements.length; i++) {
    const m = movements[i];
    running[m.owner] = m.valuation;
    if (m.kind === "contribution") invested += m.amount;
    if (m.kind === "withdrawal") invested -= m.amount;
    if (movements[i + 1]?.date === m.date) continue;
    timeline.push({
      date: m.date,
      value: round(running.employee + running.company),
      invested: round(invested),
      employee: round(running.employee),
      company: round(running.company),
    });
    unitValueHistory.push({ date: m.date, unitValue: m.unitValue });
  }
  if (holdings.length && valuationDate > (timeline.at(-1)?.date ?? "")) {
    timeline.push({
      date: valuationDate,
      value: value.total,
      invested: round(invested),
      employee: value.employee,
      company: value.company,
    });
    unitValueHistory.push({ date: valuationDate, unitValue });
  }

  // Yearly summary: contributions, rebates and the value at year end (or today).
  const years = [...new Set(movements.map((m) => yearOf(m.date)))].sort();
  let prevEndValue = 0;
  const yearly: YearSummary[] = years.map((year) => {
    const inYear = (m: ClassifiedMovement) => yearOf(m.date) === year;
    const c = sumBy(movements, (m) => inYear(m) && m.kind === "contribution");
    const r = sumBy(movements, (m) => inYear(m) && m.kind === "rebate");
    const w = sumBy(movements, (m) => inYear(m) && m.kind === "withdrawal");
    const endValue = timeline.filter((p) => yearOf(p.date) === year).at(-1)?.value ?? prevEndValue;
    const growth = round(endValue - prevEndValue - c.total + w.total);
    prevEndValue = endValue;
    return { year, ...c, rebates: r.total, endValue, growth };
  });

  const windowStartDate = new Date(`${valuationDate}T00:00:00Z`);
  windowStartDate.setUTCFullYear(windowStartDate.getUTCFullYear() - 1);
  const windowStart = windowStartDate.toISOString().slice(0, 10);
  const inWindow = (m: ClassifiedMovement) => m.date > windowStart && m.date <= valuationDate;
  const windowContributions = contributionMovements.filter(inWindow);
  const windowContributed = sumBy(windowContributions, () => true);
  const windowUnits = windowContributions.reduce((a, m) => a + m.units, 0);
  const windowCommissions = sumBy(
    movements.filter((m) => m.kind === "rebate" && inWindow(m)).map((m) => ({ ...m, amount: Math.abs(m.amount) })),
    () => true
  );
  const unitValueYearAgo = unitValueHistory.filter((p) => p.date <= windowStart).at(-1)?.unitValue;
  const monthlyAverage = ({ employee, company }: SplitTotals): SplitTotals => ({
    employee: employee / 12,
    company: company / 12,
    total: (employee + company) / 12,
  });
  const forecastBasis: ForecastBasis = {
    windowStart,
    windowEnd: valuationDate,
    avgMonthlyContribution: monthlyAverage(windowContributed),
    avgMonthlyCommission: monthlyAverage(windowCommissions),
    avgUnitCost: windowUnits ? windowContributed.total / windowUnits : unitValue,
    unitValueChange12m: unitValueYearAgo ? unitValue / unitValueYearAgo - 1 : null,
  };

  const flows = contributionMovements.map((m) => ({ date: m.date, amount: -m.amount }));
  for (const m of movements) if (m.kind === "withdrawal") flows.push({ date: m.date, amount: m.amount });
  flows.sort((a, b) => a.date.localeCompare(b.date));
  flows.push({ date: valuationDate, amount: value.total });

  return {
    accountName: portfolios[0]?.accountName ?? movements[0]?.account ?? "",
    valuationDate,
    currentYear,
    value,
    contributed,
    contributedYtd,
    contributedPrevYear,
    rebates,
    rebatesYtd,
    withdrawals: round(withdrawals),
    gain,
    marketGain,
    returnPct,
    annualizedReturn: xirr(flows),
    units: { employee: units.employee, company: units.company, total: units.employee + units.company },
    unitValue,
    firstUnitValue,
    unitValueChangePct: firstUnitValue ? unitValue / firstUnitValue - 1 : 0,
    avgCostPerUnit,
    firstDate: movements[0]?.date ?? valuationDate,
    lastContributionDate: contributionMovements.at(-1)?.date ?? null,
    contributionMonths,
    avgMonthly,
    lastMonth: { month: lastMonthKey, ...split(lastMonthEntry.employee, lastMonthEntry.company) },
    yearly,
    monthly,
    timeline,
    unitValueHistory,
    forecastBasis,
    movements: [...movements].reverse(),
  };
}
