import { DownloadIcon, LogOutIcon, RefreshCwIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { logoutAction } from "@/app/actions";
import {
  MonthlyContributionsChart,
  RebatesChart,
  SourceSplitChart,
  UnitValueChart,
  ValueChart,
  YearlyChart,
} from "@/components/dashboard/charts";
import { MovementsTable } from "@/components/dashboard/movements-table";
import { RetirementForecast } from "@/components/dashboard/retirement-forecast";
import { ContributionsSummary, KpiGrid, YearlyTable } from "@/components/dashboard/summary";
import { ThemeToggle } from "@/components/theme-toggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import type { DashboardData } from "@/lib/gnbga/analytics";
import { GnbgaSessionExpiredError } from "@/lib/gnbga/client";
import { loadDashboard } from "@/lib/gnbga/data";
import { formatDate } from "@/lib/format";
import { getSession } from "@/lib/session";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session.gnbgaCookies) redirect("/login");

  let data: DashboardData;
  try {
    data = await loadDashboard(session.gnbgaCookies);
  } catch (error) {
    if (error instanceof GnbgaSessionExpiredError) redirect("/login?expired=1");
    console.error("Failed to load GNBGA data:", error instanceof Error ? error.message : error);
    return (
      <main className="mx-auto max-w-xl p-6">
        <Alert variant="destructive">
          <AlertTitle>Could not load your PPR data</AlertTitle>
          <AlertDescription>GNBGA did not return the movements export. Please try again in a moment.</AlertDescription>
        </Alert>
        <div className="mt-4 flex gap-2">
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            <RefreshCwIcon /> Retry
          </Link>
          <form action={logoutAction}>
            <Button type="submit" variant="ghost">
              <LogOutIcon /> Sign out
            </Button>
          </form>
          <ThemeToggle />
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-svh bg-muted/40">
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Multireforma PPR</h1>
            <p className="text-xs text-muted-foreground">
              {data.accountName || session.displayName} · since {formatDate(data.firstDate)} · valued{" "}
              {formatDate(data.valuationDate)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground md:inline">{session.displayName}</span>
            <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })} prefetch={false}>
              <RefreshCwIcon /> Refresh
            </Link>
            <a href="/api/export" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <DownloadIcon /> Excel
            </a>
            <ThemeToggle />
            <form action={logoutAction}>
              <Button type="submit" variant="ghost" size="sm">
                <LogOutIcon /> Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-4 px-4 py-6 sm:px-6">
        <KpiGrid data={data} />
        <ValueChart data={data.timeline} />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ContributionsSummary data={data} />
          </div>
          <SourceSplitChart contributed={data.contributed} value={data.value} />
        </div>
        <MonthlyContributionsChart data={data.monthly} />
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <YearlyChart data={data.yearly} />
          <RebatesChart data={data.yearly} />
          <div className="lg:col-span-2 xl:col-span-1">
            <UnitValueChart data={data.unitValueHistory} avgCost={data.avgCostPerUnit} />
          </div>
        </div>
        <YearlyTable data={data} />
        <MovementsTable movements={data.movements} />
        <RetirementForecast
          forecastBasis={data.forecastBasis}
          units={data.units}
          unitValue={data.unitValue}
          value={data.value}
          annualizedReturn={data.annualizedReturn}
        />
        <p className="pb-4 text-center text-xs text-muted-foreground">
          Data fetched live from gnbga.pt (Excel export of “Pesquisa de Movimentos” + current holdings). “Commissions”
          are the <em>Subs-Retroc. Comissão</em> movements credited to the fund.
        </p>
      </main>
    </div>
  );
}
