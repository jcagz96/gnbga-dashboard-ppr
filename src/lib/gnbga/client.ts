import "server-only";

import * as cheerio from "cheerio";
import makeFetchCookie from "fetch-cookie";
import { CookieJar } from "tough-cookie";

const BASE_URL = "https://www.gnbga.pt/";
const API_URL = `${BASE_URL}DesktopModules/GNBGAServices/api/`;
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";
const LOGIN_PREFIX = "dnn$ctr644$SF_FO_TopLayer$";
// Movements are only available on the site from this date onwards.
const HISTORY_START = "2008-01-01";

export class GnbgaAuthError extends Error {}
export class GnbgaSessionExpiredError extends Error {}

export type GnbgaHolding = {
  fundCode: string;
  fundName: string;
  units: number;
  unitValue: number;
  value: number;
  valuationDate: string;
};

export type GnbgaPortfolio = {
  accountId: string;
  accountName: string;
  total: number;
  holdings: GnbgaHolding[];
};

function createClient(serializedJar?: string) {
  const jar = serializedJar
    ? CookieJar.deserializeSync(serializedJar)
    : new CookieJar();
  const fetchWithCookies = makeFetchCookie(fetch, jar);
  const request = (url: string, init: RequestInit = {}) =>
    fetchWithCookies(url, {
      ...init,
      cache: "no-store",
      headers: { "User-Agent": USER_AGENT, ...init.headers },
    });
  return { jar, request };
}

export async function login(username: string, password: string) {
  const { jar, request } = createClient();

  const home = await request(BASE_URL);
  if (!home.ok) throw new Error(`GNBGA is unavailable (HTTP ${home.status})`);
  const $home = cheerio.load(await home.text());

  const form = new FormData();
  $home("input[type=hidden]").each((_, el) => {
    const name = $home(el).attr("name");
    if (name) form.append(name, $home(el).attr("value") ?? "");
  });
  form.set("__EVENTTARGET", `${LOGIN_PREFIX}imgBtnLogin`);
  form.set("__EVENTARGUMENT", "");
  form.set(`${LOGIN_PREFIX}txtEmail`, username);
  form.set(`${LOGIN_PREFIX}txtPassword`, password);
  // The site's virtual keyboard mirrors the password into this hidden field.
  form.set("pwd", password);

  const res = await request(BASE_URL, {
    method: "POST",
    body: form,
    headers: { Referer: BASE_URL },
  });
  const $ = cheerio.load(await res.text());

  const authenticated = jar
    .getCookiesSync(BASE_URL)
    .some((c) => c.key === ".ASPXAUTH" && c.value);
  if (!authenticated) {
    const message = $("[id$=spanLoginErrorMessage]").first().text().trim();
    throw new GnbgaAuthError(message || "Invalid GNBGA username or password.");
  }

  const displayName =
    $("[id$=lblLoggedInUser]").first().text().trim() || username;
  return { cookies: JSON.stringify(jar.serializeSync()), displayName };
}

async function apiGet<T>(
  serializedJar: string,
  path: string,
  params: Record<string, string> = {}
): Promise<T> {
  const { request } = createClient(serializedJar);
  const res = await request(`${API_URL}${path}?${new URLSearchParams(params)}`, {
    headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
  });
  if (res.status === 401 || res.status === 403) {
    throw new GnbgaSessionExpiredError("GNBGA session expired.");
  }
  if (!res.ok) throw new Error(`GNBGA API ${path} failed (HTTP ${res.status})`);
  return res.json() as Promise<T>;
}

/** Downloads the "Pesquisa de Movimentos" Excel export covering the full history. */
export async function downloadMovementsExcel(serializedJar: string) {
  const documentId = await apiGet<string>(
    serializedJar,
    "Movimentos/Get_ListaMovimentos_DocumentID",
    {
      GRPCART: "OP",
      NUMCART: "%",
      DTINI: HISTORY_START,
      DTFIM: new Date().toISOString().slice(0, 10),
      startRowIndex: "1",
      maximumRows: "100000",
    }
  );
  if (!documentId || documentId === "-1") {
    throw new Error("GNBGA could not generate the Excel export right now.");
  }

  const { request } = createClient(serializedJar);
  const res = await request(
    `${BASE_URL}DocumentClick/GetStoredDocumentByID.aspx?id=${encodeURIComponent(documentId)}`
  );
  if (!res.ok) throw new Error(`Excel download failed (HTTP ${res.status})`);
  const body = Buffer.from(await res.arrayBuffer());
  if (body.subarray(0, 200).toString("latin1").toLowerCase().includes("<html")) {
    throw new GnbgaSessionExpiredError("GNBGA session expired.");
  }
  return body;
}

type CarteirasResponse = Array<{
  TotalCarteiras: number;
  ListaCarteiraFundos: Array<{
    NUMCART: string;
    Carteira: { NICKCART: string; TOTCART: number };
    ListaFundoMovimentos: Array<{
      FundosCarteira: {
        CODFUN: string;
        NOMFUN: string;
        DTINI: string;
        VLRUPLIQ: number;
        QTUP: number;
        VALOR: number;
      };
    }>;
  }>;
}>;

/** Current holdings with the latest unit value (NAV) as shown in "Lista de Carteiras". */
export async function fetchPortfolios(serializedJar: string): Promise<GnbgaPortfolio[]> {
  const data = await apiGet<CarteirasResponse>(
    serializedJar,
    "Carteira/Get_ListaCarteirasFundosMovimentos",
    { NIF: "" }
  );
  return (data[0]?.ListaCarteiraFundos ?? []).map((c) => ({
    accountId: c.NUMCART,
    accountName: c.Carteira.NICKCART.trim(),
    total: c.Carteira.TOTCART,
    holdings: c.ListaFundoMovimentos.map(({ FundosCarteira: f }) => ({
      fundCode: f.CODFUN,
      fundName: f.NOMFUN.trim(),
      units: f.QTUP,
      unitValue: f.VLRUPLIQ,
      value: f.VALOR,
      valuationDate: f.DTINI.slice(0, 10),
    })),
  }));
}
