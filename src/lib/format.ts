const eur = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });
const eurCompact = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const pct = new Intl.NumberFormat("pt-PT", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});
const num = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 4 });

export const formatEur = (n: number) => eur.format(n);
export const formatEurCompact = (n: number) => eurCompact.format(n);
export const formatPct = (n: number) => pct.format(n);
export const formatNumber = (n: number, digits = 4) =>
  digits === 4 ? num.format(n) : n.toLocaleString("pt-PT", { maximumFractionDigits: digits });
export const formatSignedEur = (n: number) => (n > 0 ? "+" : "") + eur.format(n);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
}

export function formatMonth(key: string, short = false) {
  const [y, m] = key.split("-");
  return short ? `${MONTHS[Number(m) - 1]} ${y.slice(2)}` : `${MONTHS[Number(m) - 1]} ${y}`;
}
