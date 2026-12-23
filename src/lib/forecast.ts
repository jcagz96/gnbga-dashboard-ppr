import type { ForecastBasis } from "@/lib/gnbga/analytics";

export type ScenarioId = "flat" | "trend" | "xirr";

export type Scenario = {
  id: ScenarioId;
  label: string;
  description: string;
  /** Annual unit value growth, or null when there is not enough history to derive it. */
  annualRate: number | null;
};

export type ScenarioResult = Scenario & { finalValue: number | null; finalUnits: number | null };

export type ForecastPoint = { date: string; age: number; contributed: number } & Partial<Record<ScenarioId, number>>;

export type ForecastResult = {
  retirementDate: string;
  months: number;
  monthlyNet: number;
  totalNetContributions: number;
  scenarios: ScenarioResult[];
  points: ForecastPoint[];
};

export type ForecastInput = {
  basis: ForecastBasis;
  currentUnits: number;
  currentUnitValue: number;
  currentValue: number;
  annualizedReturn: number | null;
  birthDate: string;
  retirementAge: number;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const parseIso = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
};

/** Date the person reaches `age`; a 29 February birthday falls on 1 March in non-leap years. */
export function retirementDateFor(birthDate: string, age: number): string {
  const { y, m, d } = parseIso(birthDate);
  return new Date(Date.UTC(y + age, m - 1, d)).toISOString().slice(0, 10);
}

/** Whole months from `from` until `to` (a month only counts once its day is reached). */
export function monthsBetween(from: string, to: string): number {
  const a = parseIso(from);
  const b = parseIso(to);
  return (b.y - a.y) * 12 + (b.m - a.m) - (b.d < a.d ? 1 : 0);
}

function addMonths(iso: string, months: number): string {
  const { y, m, d } = parseIso(iso);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

export function buildScenarios(basis: ForecastBasis, annualizedReturn: number | null): Scenario[] {
  return [
    {
      id: "flat",
      label: "No growth",
      description: "Unit value stays where it is today",
      annualRate: 0,
    },
    {
      id: "trend",
      label: "Last 12 months trend",
      description: "Unit value keeps changing at its last-12-months rate",
      annualRate: basis.unitValueChange12m,
    },
    {
      id: "xirr",
      label: "Historical return",
      description: "Unit value grows at your all-time annualized return (XIRR)",
      annualRate: annualizedReturn,
    },
  ];
}

/**
 * Projects the PPR month by month until retirement. Every month the net contribution
 * (12-month average contribution minus 12-month average commission) buys units at the
 * 12-month average unit cost, and both purchase and market unit prices grow at the scenario rate.
 */
export function simulateRetirement(input: ForecastInput): ForecastResult {
  const { basis, currentUnits, currentUnitValue, currentValue, annualizedReturn, birthDate, retirementAge } = input;
  if (!ISO_DATE.test(birthDate)) throw new Error("Enter a valid date of birth.");
  if (!Number.isFinite(retirementAge) || retirementAge <= 0) throw new Error("Enter a valid retirement age.");

  const startDate = basis.windowEnd;
  if (birthDate >= startDate) throw new Error("The date of birth must be in the past.");
  const retirementDate = retirementDateFor(birthDate, retirementAge);
  const months = monthsBetween(startDate, retirementDate);
  if (months <= 0) throw new Error("The retirement date must be at least one month in the future.");

  const monthlyNet = basis.avgMonthlyContribution - basis.avgMonthlyCommission;
  const scenarios = buildScenarios(basis, annualizedReturn);
  const birth = parseIso(birthDate);
  const ageAt = (iso: string) => {
    const { y, m, d } = parseIso(iso);
    return y - birth.y - (m < birth.m || (m === birth.m && d < birth.d) ? 1 : 0);
  };

  const pointAt = (month: number): ForecastPoint => {
    const date = month === months ? retirementDate : addMonths(startDate, month);
    return { date, age: ageAt(date), contributed: currentValue + monthlyNet * month };
  };
  const pointMonths: number[] = [];
  for (let month = 0; month <= months; month += 12) pointMonths.push(month);
  if (months % 12 !== 0) pointMonths.push(months);
  const points = pointMonths.map(pointAt);

  const results: ScenarioResult[] = scenarios.map((scenario) => {
    const rate = scenario.annualRate;
    if (rate === null || rate <= -1) return { ...scenario, finalValue: null, finalUnits: null };
    const growth = (month: number) => Math.pow(1 + rate, month / 12);
    const marketValue = (units: number, month: number) => units * currentUnitValue * growth(month);

    let units = currentUnits;
    let pointIndex = 0;
    for (let month = 0; month <= months; month++) {
      if (month > 0 && basis.avgUnitCost > 0) units += monthlyNet / (basis.avgUnitCost * growth(month));
      if (pointMonths[pointIndex] === month) points[pointIndex++][scenario.id] = marketValue(units, month);
    }
    return { ...scenario, finalValue: marketValue(units, months), finalUnits: units };
  });

  return {
    retirementDate,
    months,
    monthlyNet,
    totalNetContributions: monthlyNet * months,
    scenarios: results,
    points,
  };
}
