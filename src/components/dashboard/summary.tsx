import type { LucideIcon } from "lucide-react";
import { BadgePercentIcon, BuildingIcon, CalendarIcon, CoinsIcon, PiggyBankIcon, TrendingUpIcon, UserIcon, WalletIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { DashboardData } from "@/lib/gnbga/analytics";
import { cn } from "@/lib/utils";
import { formatDate, formatEur, formatMonth, formatNumber, formatPct, formatSignedEur } from "@/lib/format";

function Kpi({
  title,
  value,
  icon: Icon,
  children,
  accent,
}: {
  title: string;
  value: string;
  icon: LucideIcon;
  children?: React.ReactNode;
  accent?: string;
}) {
  return (
    <Card size="sm" className="gap-2">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardDescription className="font-medium">{title}</CardDescription>
        <div className={cn("flex size-8 items-center justify-center rounded-md bg-muted", accent)}>
          <Icon className="size-4" />
        </div>
      </CardHeader>
      <CardContent className="grid gap-1">
        <div className="text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
        <div className="text-xs text-muted-foreground">{children}</div>
      </CardContent>
    </Card>
  );
}

const Delta = ({ value, children }: { value: number; children: React.ReactNode }) => (
  <span className={cn("font-medium", value >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}>
    {children}
  </span>
);

export function KpiGrid({ data }: { data: DashboardData }) {
  const y = data.currentYear;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi title="Current value" value={formatEur(data.value.total)} icon={WalletIcon} accent="bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300">
        <Delta value={data.gain}>{formatSignedEur(data.gain)}</Delta> vs. contributed · as of {formatDate(data.valuationDate)}
      </Kpi>
      <Kpi title="Total contributed" value={formatEur(data.contributed.total)} icon={PiggyBankIcon}>
        Me {formatEur(data.contributed.employee)} · Company {formatEur(data.contributed.company)}
      </Kpi>
      <Kpi title="Total return" value={formatPct(data.returnPct)} icon={TrendingUpIcon}>
        {data.annualizedReturn !== null ? (
          <>
            <Delta value={data.annualizedReturn}>{formatPct(data.annualizedReturn)}</Delta> annualized (money-weighted)
          </>
        ) : (
          "Not enough history for an annualized return"
        )}
      </Kpi>
      <Kpi title="Commissions (all time)" value={formatEur(data.rebates.total)} icon={BadgePercentIcon} accent="bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300">
        {formatEur(data.rebatesYtd.total)} in {y} · credited back as units
      </Kpi>

      <Kpi title="My contributions (Multireforma)" value={formatEur(data.contributed.employee)} icon={UserIcon} accent="bg-[color-mix(in_oklch,var(--chart-1)_20%,transparent)]">
        {formatEur(data.contributedYtd.employee)} in {y} · avg {formatEur(data.avgMonthly.employee)}/month
      </Kpi>
      <Kpi title="Company contributions (Empresa)" value={formatEur(data.contributed.company)} icon={BuildingIcon} accent="bg-[color-mix(in_oklch,var(--chart-2)_20%,transparent)]">
        {formatEur(data.contributedYtd.company)} in {y} · avg {formatEur(data.avgMonthly.company)}/month
      </Kpi>
      <Kpi title={`Contributed in ${y}`} value={formatEur(data.contributedYtd.total)} icon={CalendarIcon}>
        {data.contributedPrevYear.total > 0 ? (
          <>
            <Delta value={data.contributedYtd.total - data.contributedPrevYear.total}>
              {formatSignedEur(data.contributedYtd.total - data.contributedPrevYear.total)}
            </Delta>{" "}
            vs. {y - 1} ({formatEur(data.contributedPrevYear.total)})
          </>
        ) : (
          `${formatEur(data.contributedYtd.employee)} me · ${formatEur(data.contributedYtd.company)} company`
        )}
      </Kpi>
      <Kpi title="Units held" value={formatNumber(data.units.total)} icon={CoinsIcon}>
        UP € {formatNumber(data.unitValue)} (<Delta value={data.unitValueChangePct}>{formatPct(data.unitValueChangePct)}</Delta> since start) · avg cost € {formatNumber(data.avgCostPerUnit)}
      </Kpi>
    </div>
  );
}

export function ContributionsSummary({ data }: { data: DashboardData }) {
  const y = data.currentYear;
  const rows = [
    { label: "All time", c: data.contributed, r: data.rebates },
    { label: `${y} (current year)`, c: data.contributedYtd, r: data.rebatesYtd },
    ...(data.contributedPrevYear.total > 0
      ? [{ label: String(y - 1), c: data.contributedPrevYear, r: null }]
      : []),
  ];

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Me vs. company</CardTitle>
        <CardDescription>
          Last contribution {data.lastContributionDate ? formatDate(data.lastContributionDate) : "–"}
          {data.lastMonth.month ? ` · ${formatMonth(data.lastMonth.month)}: ${formatEur(data.lastMonth.employee)} me + ${formatEur(data.lastMonth.company)} company` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Period</TableHead>
              <TableHead className="text-right">Me</TableHead>
              <TableHead className="text-right">Company</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ label, c }) => (
              <TableRow key={label}>
                <TableCell className="font-medium">{label}</TableCell>
                <TableCell className="text-right tabular-nums">{formatEur(c.employee)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatEur(c.company)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{formatEur(c.total)}</TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell className="font-medium">Commissions (all time)</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.rebates.employee)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.rebates.company)}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{formatEur(data.rebates.total)}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Commissions ({y})</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.rebatesYtd.employee)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.rebatesYtd.company)}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{formatEur(data.rebatesYtd.total)}</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Current value</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.value.employee)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.value.company)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.value.total)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  );
}

export function YearlyTable({ data }: { data: DashboardData }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Year by year</CardTitle>
        <CardDescription>Contributions, commissions and growth per calendar year</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Year</TableHead>
              <TableHead className="text-right">Me</TableHead>
              <TableHead className="text-right">Company</TableHead>
              <TableHead className="text-right">Total contributed</TableHead>
              <TableHead className="text-right">Commissions</TableHead>
              <TableHead className="text-right">Investment growth</TableHead>
              <TableHead className="text-right">Value at year end</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...data.yearly].reverse().map((r) => (
              <TableRow key={r.year}>
                <TableCell className="font-medium">
                  {r.year} {r.year === data.currentYear && <Badge variant="secondary" className="ml-1">YTD</Badge>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatEur(r.employee)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatEur(r.company)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{formatEur(r.total)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatEur(r.rebates)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  <Delta value={r.growth}>{formatSignedEur(r.growth)}</Delta>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatEur(r.endValue)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.contributed.employee)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.contributed.company)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.contributed.total)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.rebates.total)}</TableCell>
              <TableCell className="text-right tabular-nums">
                <Delta value={data.gain}>{formatSignedEur(data.gain)}</Delta>
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatEur(data.value.total)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  );
}
