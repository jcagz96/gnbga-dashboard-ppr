import "server-only";

import { buildDashboard } from "./analytics";
import { downloadMovementsExcel, fetchPortfolios } from "./client";
import { parseMovementsExport } from "./parse";

export async function loadDashboard(gnbgaCookies: string) {
  const [excel, portfolios] = await Promise.all([
    downloadMovementsExcel(gnbgaCookies),
    fetchPortfolios(gnbgaCookies),
  ]);
  return buildDashboard(parseMovementsExport(excel), portfolios);
}
