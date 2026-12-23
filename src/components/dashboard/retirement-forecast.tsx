"use client";

import { CalculatorIcon, InfoIcon } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Area, AreaChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { simulateRetirement, type ForecastResult, type ScenarioId } from "@/lib/forecast";
import type { DashboardData } from "@/lib/gnbga/analytics";
import { formatDate, formatEur, formatEurCompact, formatNumber, formatPct } from "@/lib/format";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "ppr-retirement-forecast";
const STORAGE_EVENT = "ppr-retirement-forecast-change";

type SavedInputs = { birthDate: string; retirementAge: number };

function subscribeToSavedInputs(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(STORAGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(STORAGE_EVENT, onChange);
  };
}

const readSavedInputs = () => localStorage.getItem(STORAGE_KEY);

function parseSavedInputs(raw: string | null): SavedInputs | null {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<SavedInputs> | null;
    return typeof saved?.birthDate === "string" && typeof saved.retirementAge === "number"
      ? { birthDate: saved.birthDate, retirementAge: saved.retirementAge }
      : null;
  } catch {
    return null;
  }
}

const forecastConfig = {
  flat: { label: "No growth", color: "var(--chart-3)" },
  trend: { label: "Last 12 months trend", color: "var(--chart-1)" },
  xirr: { label: "Historical return", color: "var(--chart-2)" },
} satisfies ChartConfig;

const sourceConfig = {
  employee: { label: "Me (Multireforma)", color: "var(--chart-1)" },
  company: { label: "Company (Multireforma-Empresa)", color: "var(--chart-2)" },
} satisfies ChartConfig;

const eurTooltip = (config: ChartConfig) => (
  <ChartTooltipContent
    formatter={(v, name, item) => (
      <div className="flex w-full items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="size-2.5 rounded-[2px]" style={{ background: item.color }} />
          {config[String(name)]?.label ?? name}
        </span>
        <span className="font-mono font-medium tabular-nums text-foreground">{formatEur(Number(v))}</span>
      </div>
    )}
  />
);

const pointLabel = (_: unknown, payload?: ReadonlyArray<{ payload?: { date?: string; age?: number } }>) =>
  payload?.[0]?.payload?.date ? `${formatDate(payload[0].payload.date)} · age ${payload[0].payload.age}` : "";

function ForecastChart({ result }: { result: ForecastResult }) {
  const [view, setView] = useState<"scenarios" | "source">("scenarios");
  const available = result.scenarios.filter((s) => s.finalValue !== null);
  const [picked, setPicked] = useState<ScenarioId>("trend");
  const scenarioId = available.some((s) => s.id === picked) ? picked : available[0]?.id;
  const sourceData = scenarioId
    ? result.points.map((p) => ({ date: p.date, age: p.age, ...p.bySource[scenarioId] }))
    : [];
  const xAxis = <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={32} tickFormatter={(d: string) => d.slice(0, 4)} />;
  const yAxis = <YAxis tickLine={false} axisLine={false} width={80} tickFormatter={(v: number) => formatEurCompact(v)} />;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
          <TabsList>
            <TabsTrigger value="scenarios">Scenarios</TabsTrigger>
            <TabsTrigger value="source">By source</TabsTrigger>
          </TabsList>
        </Tabs>
        {view === "source" && available.length > 0 && (
          <Tabs value={scenarioId} onValueChange={(v) => setPicked(v as ScenarioId)}>
            <TabsList>
              {available.map((s) => (
                <TabsTrigger key={s.id} value={s.id}>
                  {s.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}
      </div>
      {view === "scenarios" ? (
        <ChartContainer config={forecastConfig} className="aspect-auto h-80 w-full">
          <LineChart data={result.points} margin={{ left: 8, right: 16, top: 8 }}>
            <CartesianGrid vertical={false} />
            {xAxis}
            {yAxis}
            <ChartTooltip content={eurTooltip(forecastConfig)} labelFormatter={pointLabel} />
            <ChartLegend content={<ChartLegendContent />} />
            {available.map((s) => (
              <Line key={s.id} dataKey={s.id} type="monotone" stroke={`var(--color-${s.id})`} strokeWidth={2} dot={false} />
            ))}
          </LineChart>
        </ChartContainer>
      ) : (
        <ChartContainer config={sourceConfig} className="aspect-auto h-80 w-full">
          <AreaChart data={sourceData} margin={{ left: 8, right: 16, top: 8 }}>
            <defs>
              {(["employee", "company"] as const).map((key) => (
                <linearGradient key={key} id={`forecast-fill-${key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={`var(--color-${key})`} stopOpacity={0.5} />
                  <stop offset="95%" stopColor={`var(--color-${key})`} stopOpacity={0.05} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} />
            {xAxis}
            {yAxis}
            <ChartTooltip content={eurTooltip(sourceConfig)} labelFormatter={pointLabel} />
            <ChartLegend content={<ChartLegendContent />} />
            <Area dataKey="company" stackId="s" type="monotone" stroke="var(--color-company)" fill="url(#forecast-fill-company)" strokeWidth={2} />
            <Area dataKey="employee" stackId="s" type="monotone" stroke="var(--color-employee)" fill="url(#forecast-fill-employee)" strokeWidth={2} />
          </AreaChart>
        </ChartContainer>
      )}
    </div>
  );
}

type Props = Pick<DashboardData, "forecastBasis" | "units" | "unitValue" | "value" | "annualizedReturn">;

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function RetirementForecast({ forecastBasis: basis, units, unitValue, value, annualizedReturn }: Props) {
  const savedRaw = useSyncExternalStore(subscribeToSavedInputs, readSavedInputs, () => null);
  const saved = useMemo(() => parseSavedInputs(savedRaw), [savedRaw]);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const run = (inputs: SavedInputs): { result: ForecastResult | null; error: string | null } => {
    try {
      const result = simulateRetirement({
        basis,
        currentUnits: units,
        currentUnitValue: unitValue,
        annualizedReturn,
        ...inputs,
      });
      return { result, error: null };
    } catch (e) {
      return { result: null, error: e instanceof Error ? e.message : "Could not calculate the forecast." };
    }
  };

  // Saved inputs are recalculated on every load, so the forecast always reflects the latest data.
  const savedForecast = saved ? run(saved) : { result: null, error: null };
  const result = submitError ? null : savedForecast.result;
  const error = submitError ?? savedForecast.error;

  function calculate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const inputs = { birthDate: String(form.get("birthDate") ?? ""), retirementAge: Number(form.get("retirementAge")) };
    const { error } = run(inputs);
    setSubmitError(error);
    if (!error) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs));
      window.dispatchEvent(new Event(STORAGE_EVENT));
    }
  }

  const monthlyNet = basis.avgMonthlyContribution.total - basis.avgMonthlyCommission.total;
  const years = result ? Math.floor(result.months / 12) : 0;
  const remainingMonths = result ? result.months % 12 : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          Retirement forecast
          <Tooltip>
            <TooltipTrigger
              delay={100}
              aria-label="How the retirement forecast works"
              className="inline-flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <InfoIcon className="size-4" />
            </TooltipTrigger>
            <TooltipContent side="top" className="block max-w-sm space-y-2 p-3 leading-relaxed">
              <p className="font-medium">How this forecast works</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  Takes the last 12 months: average monthly contribution (you + company) minus the average commission gives the net
                  monthly investment.
                </li>
                <li>Every month until your retirement date, that net amount buys units at the 12-month average unit cost.</li>
                <li>Your current units plus the ones bought are valued at today&apos;s unit value.</li>
                <li>
                  The three scenarios only differ in how the unit price evolves each year: no growth, the last 12 months trend, or your
                  historical annualized return (XIRR).
                </li>
                <li>
                  Assumes contributions stay the same until retirement. Amounts are nominal (no inflation or taxes). It is a simulation,
                  not advice.
                </li>
              </ul>
            </TooltipContent>
          </Tooltip>
        </CardTitle>
        <CardDescription>
          Projects your PPR until retirement using the averages of the last 12 months ({formatDate(basis.windowStart)} –{" "}
          {formatDate(basis.windowEnd)})
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        {/* Remount when the saved inputs load so the uncontrolled fields pick up their default values. */}
        <form key={savedRaw ?? ""} onSubmit={calculate} className="flex flex-wrap items-end gap-4">
          <div className="grid gap-2">
            <Label htmlFor="birthDate">Date of birth</Label>
            <Input id="birthDate" name="birthDate" type="date" required max={basis.windowEnd} defaultValue={saved?.birthDate} className="w-44" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="retirementAge">Retirement age</Label>
            <Input id="retirementAge" defaultValue={saved?.retirementAge} name="retirementAge" type="number" required min={1} max={120} step={1} placeholder="e.g. 67" className="w-32" />
          </div>
          <Button type="submit">
            <CalculatorIcon /> Calculate
          </Button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            label="Avg. monthly contribution"
            value={formatEur(basis.avgMonthlyContribution.total)}
            hint={`Me ${formatEur(basis.avgMonthlyContribution.employee)} · Company ${formatEur(basis.avgMonthlyContribution.company)}`}
          />
          <Stat label="Avg. monthly commission" value={`− ${formatEur(basis.avgMonthlyCommission.total)}`} hint="Subtracted from each contribution" />
          <Stat label="Net monthly investment" value={formatEur(monthlyNet)} hint={`Buys units at € ${formatNumber(basis.avgUnitCost)} (12-month avg. cost)`} />
          <Stat
            label="Unit value, last 12 months"
            value={basis.unitValueChange12m === null ? "–" : formatPct(basis.unitValueChange12m)}
            hint={`Today € ${formatNumber(unitValue)} · XIRR ${annualizedReturn === null ? "–" : formatPct(annualizedReturn)}`}
          />
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {result && (
          <>
            <p className="text-sm text-muted-foreground">
              Retirement on <span className="font-medium text-foreground">{formatDate(result.retirementDate)}</span> · {years} year
              {years === 1 ? "" : "s"}
              {remainingMonths ? ` and ${remainingMonths} month${remainingMonths === 1 ? "" : "s"}` : ""} from now · {formatEur(result.totalNetContributions)} of future
              net contributions on top of today&apos;s {formatEur(value.total)}
            </p>
            {result.monthlyNet <= 0 && (
              <Alert>
                <AlertDescription>
                  There is no positive net contribution in the last 12 months, so the forecast only grows the units you already hold.
                </AlertDescription>
              </Alert>
            )}
            <div className="grid gap-3 md:grid-cols-3">
              {result.scenarios.map((s) => (
                <div key={s.id} className="rounded-lg border p-4">
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <span className="size-2.5 rounded-[2px]" style={{ background: forecastConfig[s.id].color }} />
                    {s.label}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {s.description}
                    {s.annualRate !== null && ` (${formatPct(s.annualRate)}/year)`}
                  </div>
                  <div className={cn("mt-3 text-2xl font-semibold tracking-tight tabular-nums", s.finalValue === null && "text-muted-foreground")}>
                    {s.finalValue === null ? "Not enough history" : formatEur(s.finalValue)}
                  </div>
                  {s.finalUnits !== null && (
                    <div className="text-xs text-muted-foreground tabular-nums">{formatNumber(s.finalUnits, 2)} units at retirement</div>
                  )}
                </div>
              ))}
            </div>
            <ForecastChart result={result} />
            <p className="text-xs text-muted-foreground">
              Simulation, not advice: each month the net contribution buys units at the 12-month average unit cost; units are valued at
              today&apos;s unit value. Both prices grow at the scenario rate. Amounts are nominal (no inflation or taxes).
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
