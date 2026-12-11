"use client";

import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ClassifiedMovement, MovementKind, Owner } from "@/lib/gnbga/analytics";
import { formatDate, formatEur, formatNumber } from "@/lib/format";

const kindLabel: Record<MovementKind, string> = {
  contribution: "Contribution",
  rebate: "Commission rebate",
  withdrawal: "Withdrawal",
  other: "Other",
};

const ownerLabel: Record<Owner, string> = { employee: "Me", company: "Company" };

type Filter = { year: string; owner: string; kind: string };

function FilterSelect({
  value,
  onChange,
  items,
}: {
  value: string;
  onChange: (v: string) => void;
  items: Record<string, string>;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(String(v))} items={items}>
      <SelectTrigger size="sm" className="min-w-32">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(items).map(([v, label]) => (
          <SelectItem key={v} value={v}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function MovementsTable({ movements }: { movements: ClassifiedMovement[] }) {
  const [filter, setFilter] = useState<Filter>({ year: "all", owner: "all", kind: "all" });

  const years = useMemo(
    () => [...new Set(movements.map((m) => m.date.slice(0, 4)))].sort().reverse(),
    [movements]
  );

  const rows = movements.filter(
    (m) =>
      (filter.year === "all" || m.date.startsWith(filter.year)) &&
      (filter.owner === "all" || m.owner === filter.owner) &&
      (filter.kind === "all" || m.kind === filter.kind)
  );
  const total = rows.reduce((a, m) => a + (m.kind === "withdrawal" ? -m.amount : m.amount), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Movements</CardTitle>
        <CardDescription>All rows from the GNBGA “Pesquisa de Movimentos” Excel export</CardDescription>
        <CardAction className="flex flex-wrap gap-2">
          <FilterSelect
            value={filter.year}
            onChange={(year) => setFilter((f) => ({ ...f, year }))}
            items={{ all: "All years", ...Object.fromEntries(years.map((y) => [y, y])) }}
          />
          <FilterSelect
            value={filter.owner}
            onChange={(owner) => setFilter((f) => ({ ...f, owner }))}
            items={{ all: "Both funds", employee: "Me (Multireforma)", company: "Company (Empresa)" }}
          />
          <FilterSelect
            value={filter.kind}
            onChange={(kind) => setFilter((f) => ({ ...f, kind }))}
            items={{ all: "All operations", contribution: "Contributions", rebate: "Commission rebates", withdrawal: "Withdrawals" }}
          />
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="max-h-[480px] overflow-auto rounded-lg border">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-muted/80 backdrop-blur">
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Fund</TableHead>
                <TableHead>Operation</TableHead>
                <TableHead className="text-right">Units</TableHead>
                <TableHead className="text-right">Unit value</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Unit balance</TableHead>
                <TableHead className="text-right">Valuation</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((m, i) => (
                <TableRow key={`${m.date}-${m.fund}-${m.operation}-${i}`}>
                  <TableCell className="whitespace-nowrap">{formatDate(m.date)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: m.owner === "employee" ? "var(--chart-1)" : "var(--chart-2)" }}
                      />
                      <span className="whitespace-nowrap">{m.fund}</span>
                      <span className="text-xs text-muted-foreground">({ownerLabel[m.owner]})</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={m.kind === "contribution" ? "secondary" : m.kind === "withdrawal" ? "destructive" : "outline"} title={m.operation}>
                      {kindLabel[m.kind]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(m.units)}</TableCell>
                  <TableCell className="text-right tabular-nums">€ {formatNumber(m.unitValue)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatEur(m.amount)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(m.unitBalance)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatEur(m.valuation)}</TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    No movements match the selected filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
            <TableFooter className="sticky bottom-0 bg-muted/80 backdrop-blur">
              <TableRow>
                <TableCell colSpan={5}>{rows.length} movements</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{formatEur(total)}</TableCell>
                <TableCell colSpan={2} />
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
