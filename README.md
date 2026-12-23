# GNBGA PPR Dashboard

Next.js + shadcn/ui dashboard for the **Multireforma** PPR held at [GNB Gestão de Ativos](https://www.gnbga.pt/).

You sign in with your GNBGA credentials; the server logs in to gnbga.pt, downloads the
**Carteiras → Pesquisa de Movimentos → Excel** export (full history since 2008), parses it and
renders the dashboard.

## What it shows

- Current value, total contributed, total return and money-weighted annualized return (XIRR)
- Contributions by **me** (`Multireforma`) vs **company** (`Multireforma-Empresa`) – all time, current year and previous year
- Commissions (`Subs-Retroc. Comissão` movements) – all time and per year
- Portfolio value vs. contributed over time (total or split by source)
- Monthly contributions, yearly contributions + investment growth
- Unit value (NAV) history vs. your average purchase cost
- Year-by-year table and the full, filterable movements list
- Retirement forecast: enter your date of birth and retirement age to project the PPR value at retirement.
  Each month the last-12-months average contribution (me + company) minus the average commission buys units
  at the last-12-months average unit cost, under three scenarios: no growth, last-12-months unit value trend
  and historical annualized return (XIRR). A "By source" tab splits the projected value into me vs. company for the
  selected scenario. Inputs are remembered in the browser (localStorage) and the forecast
  is recalculated automatically on the next visit.
- Download of the original Excel export
- Light, dark or system theme (default: system), chosen from the header menu and remembered in the browser (localStorage)

## Setup

```bash
npm install
# required: secret used to encrypt the session cookie (>= 32 chars)
echo "SESSION_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")" > .env.local
npm run dev
```

Open http://localhost:3000 and sign in with your GNBGA username/password.

> Behind a TLS-intercepting proxy, run with `NODE_OPTIONS=--use-system-ca`.

## How it works

| Step | Implementation |
| --- | --- |
| Login | ASP.NET WebForms postback to `https://www.gnbga.pt/` (`src/lib/gnbga/client.ts`) |
| Excel export | `Movimentos/Get_ListaMovimentos_DocumentID` → `DocumentClick/GetStoredDocumentByID.aspx` |
| Current holdings | `Carteira/Get_ListaCarteirasFundosMovimentos` |
| Parsing | `src/lib/gnbga/parse.ts` (the `.xls` is a UTF-16 tab-separated file) |
| Metrics | `src/lib/gnbga/analytics.ts` |

## Security

- Your password is only sent to gnbga.pt during sign-in and is **never stored**.
- Only the GNBGA session cookies are kept, encrypted (iron-session) in an `httpOnly` cookie.
- When the GNBGA session expires you are asked to sign in again.
- The app does not need any GNBGA credentials in `.env` files.
