"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Label, Line, LineChart, Pie, PieChart, ReferenceLine, XAxis, YAxis } from "recharts";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DashboardData } from "@/lib/gnbga/analytics";
import { formatDate, formatEur, formatEurCompact, formatMonth, formatNumber } from "@/lib/format";
import { useState } from "react";

const sourceConfig = {
  employee: { label: "Me (Multireforma)", color: "var(--chart-1)" },
  company: { label: "Company (Multireforma-Empresa)", color: "var(--chart-2)" },
} satisfies ChartConfig;

const eurTooltip = (
  <ChartTooltipContent
    formatter={(value, name, item) => (
      <div className="flex w-full items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="size-2.5 rounded-[2px]" style={{ background: item.color ?? item.payload?.fill }} />
          {String(sourceConfig[name as keyof typeof sourceConfig]?.label ?? valueConfig[name as keyof typeof valueConfig]?.label ?? name)}
        </span>
        <span className="font-mono font-medium tabular-nums text-foreground">{formatEur(Number(value))}</span>
      </div>
    )}
  />
);

const valueConfig = {
  value: { label: "Portfolio value", color: "var(--chart-1)" },
  invested: { label: "Total contributed", color: "var(--chart-3)" },
  ...sourceConfig,
} satisfies ChartConfig;

export function ValueChart({ data }: { data: DashboardData["timeline"] }) {
  const [view, setView] = useState<"total" | "source">("total");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Portfolio evolution</CardTitle>
        <CardDescription>Value of the PPR vs. money contributed over time</CardDescription>
        <CardAction>
          <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
            <TabsList>
              <TabsTrigger value="total">Value vs contributed</TabsTrigger>
              <TabsTrigger value="source">By source</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ChartContainer config={valueConfig} className="aspect-auto h-80 w-full">
          <AreaChart data={data} margin={{ left: 8, right: 8, top: 8 }}>
            <defs>
              {(["value", "invested", "employee", "company"] as const).map((key) => (
                <linearGradient key={key} id={`fill-${key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={`var(--color-${key})`} stopOpacity={0.5} />
                  <stop offset="95%" stopColor={`var(--color-${key})`} stopOpacity={0.05} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={40} tickFormatter={(d: string) => formatMonth(d.slice(0, 7), true)} />
            <YAxis tickLine={false} axisLine={false} width={70} tickFormatter={(v: number) => formatEurCompact(v)} />
            <ChartTooltip
              content={eurTooltip}
              labelFormatter={(_, payload) => (payload?.[0] ? formatDate(String(payload[0].payload.date)) : "")}
            />
            <ChartLegend content={<ChartLegendContent />} />
            {view === "total" ? (
              <>
                <Area dataKey="invested" type="stepAfter" stroke="var(--color-invested)" fill="url(#fill-invested)" strokeWidth={2} />
                <Area dataKey="value" type="monotone" stroke="var(--color-value)" fill="url(#fill-value)" strokeWidth={2} />
              </>
            ) : (
              <>
                <Area dataKey="company" stackId="s" type="monotone" stroke="var(--color-company)" fill="url(#fill-company)" strokeWidth={2} />
                <Area dataKey="employee" stackId="s" type="monotone" stroke="var(--color-employee)" fill="url(#fill-employee)" strokeWidth={2} />
              </>
            )}
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export function MonthlyContributionsChart({ data }: { data: DashboardData["monthly"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly contributions</CardTitle>
        <CardDescription>Salary deduction vs. company contribution per month</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={sourceConfig} className="aspect-auto h-72 w-full">
          <BarChart data={data} margin={{ left: 8, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} minTickGap={16} tickFormatter={(m: string) => formatMonth(m, true)} />
            <YAxis tickLine={false} axisLine={false} width={60} tickFormatter={(v: number) => formatEurCompact(v)} />
            <ChartTooltip content={eurTooltip} labelFormatter={(m) => formatMonth(String(m))} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="employee" stackId="a" fill="var(--color-employee)" />
            <Bar dataKey="company" stackId="a" fill="var(--color-company)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

const yearlyConfig = {
  employee: { label: "Me", color: "var(--chart-1)" },
  company: { label: "Company", color: "var(--chart-2)" },
  growth: { label: "Investment growth", color: "var(--chart-4)" },
} satisfies ChartConfig;

export function YearlyChart({ data }: { data: DashboardData["yearly"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Contributions per year</CardTitle>
        <CardDescription>Who put money in each year, plus investment growth</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={yearlyConfig} className="aspect-auto h-72 w-full">
          <BarChart data={data} margin={{ left: 8, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="year" tickLine={false} axisLine={false} />
            <YAxis tickLine={false} axisLine={false} width={60} tickFormatter={(v: number) => formatEurCompact(v)} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name, item) => (
                    <div className="flex w-full items-center justify-between gap-4">
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <span className="size-2.5 rounded-[2px]" style={{ background: item.color }} />
                        {String(yearlyConfig[name as keyof typeof yearlyConfig]?.label ?? name)}
                      </span>
                      <span className="font-mono font-medium tabular-nums text-foreground">{formatEur(Number(value))}</span>
                    </div>
                  )}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="employee" fill="var(--color-employee)" radius={4} />
            <Bar dataKey="company" fill="var(--color-company)" radius={4} />
            <Bar dataKey="growth" fill="var(--color-growth)" radius={4} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

const rebateConfig = { rebates: { label: "Commission rebates", color: "var(--chart-5)" } } satisfies ChartConfig;

export function RebatesChart({ data }: { data: DashboardData["yearly"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Commissions per year</CardTitle>
        <CardDescription>Subs-Retroc. Comissão – commissions credited back as units</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={rebateConfig} className="aspect-auto h-72 w-full">
          <BarChart data={data} margin={{ left: 8, right: 8, top: 24 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="year" tickLine={false} axisLine={false} />
            <YAxis tickLine={false} axisLine={false} width={60} tickFormatter={(v: number) => formatEur(v)} />
            <ChartTooltip content={<ChartTooltipContent formatter={(v) => <span className="font-mono tabular-nums">{formatEur(Number(v))}</span>} />} />
            <Bar dataKey="rebates" fill="var(--color-rebates)" radius={4} label={{ position: "top", fontSize: 11, formatter: (v: unknown) => formatEur(Number(v)) }} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

const unitConfig = { unitValue: { label: "Unit value (UP)", color: "var(--chart-3)" } } satisfies ChartConfig;

export function UnitValueChart({ data, avgCost }: { data: DashboardData["unitValueHistory"]; avgCost: number }) {
  const values = data.map((d) => d.unitValue);
  const min = Math.min(...values, avgCost);
  const max = Math.max(...values, avgCost);
  const pad = (max - min) * 0.15 || 0.1;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Unit value (NAV) evolution</CardTitle>
        <CardDescription>Price of one Multireforma unit vs. your average purchase cost</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={unitConfig} className="aspect-auto h-72 w-full">
          <LineChart data={data} margin={{ left: 8, right: 16, top: 16 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={40} tickFormatter={(d: string) => formatMonth(d.slice(0, 7), true)} />
            <YAxis tickLine={false} axisLine={false} width={60} domain={[min - pad, max + pad]} tickFormatter={(v: number) => formatNumber(v, 2)} />
            <ChartTooltip
              content={<ChartTooltipContent formatter={(v) => <span className="font-mono tabular-nums">€ {formatNumber(Number(v))}</span>} />}
              labelFormatter={(_, payload) => (payload?.[0] ? formatDate(String(payload[0].payload.date)) : "")}
            />
            <ReferenceLine y={avgCost} stroke="var(--muted-foreground)" strokeDasharray="4 4">
              <Label value={`Avg. cost € ${formatNumber(avgCost)}`} position="insideBottomRight" fontSize={11} fill="var(--muted-foreground)" />
            </ReferenceLine>
            <Line dataKey="unitValue" type="monotone" stroke="var(--color-unitValue)" strokeWidth={2} dot={false} />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export function SourceSplitChart({ contributed, value }: { contributed: DashboardData["contributed"]; value: DashboardData["value"] }) {
  const data = [
    { source: "employee", amount: contributed.employee, fill: "var(--color-employee)" },
    { source: "company", amount: contributed.company, fill: "var(--color-company)" },
  ];

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle>Who funded the PPR</CardTitle>
        <CardDescription>Share of all-time contributions</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center gap-4">
        <ChartContainer config={sourceConfig} className="mx-auto aspect-square h-56">
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent nameKey="source" hideLabel formatter={(v, n) => (
              <div className="flex w-full justify-between gap-4">
                <span className="text-muted-foreground">{sourceConfig[n as keyof typeof sourceConfig]?.label}</span>
                <span className="font-mono tabular-nums">{formatEur(Number(v))}</span>
              </div>
            )} />} />
            <Pie data={data} dataKey="amount" nameKey="source" innerRadius={60} strokeWidth={4}>
              {data.map((d) => (
                <Cell key={d.source} fill={d.fill} />
              ))}
              <Label
                content={({ viewBox }) =>
                  viewBox && "cx" in viewBox ? (
                    <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                      <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-lg font-semibold">
                        {formatEurCompact(contributed.total)}
                      </tspan>
                      <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) + 20} className="fill-muted-foreground text-xs">
                        contributed
                      </tspan>
                    </text>
                  ) : null
                }
              />
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="grid grid-cols-2 gap-3 text-sm">
          {(["employee", "company"] as const).map((k) => (
            <div key={k} className="rounded-lg border p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="size-2.5 rounded-[2px]" style={{ background: sourceConfig[k].color }} />
                {k === "employee" ? "Me" : "Company"}
              </div>
              <div className="mt-1 font-semibold tabular-nums">
                {contributed.total ? Math.round((contributed[k] / contributed.total) * 100) : 0}%
              </div>
              <div className="text-xs text-muted-foreground tabular-nums">Now worth {formatEur(value[k])}</div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
