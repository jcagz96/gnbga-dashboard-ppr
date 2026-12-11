import { downloadMovementsExcel, GnbgaSessionExpiredError } from "@/lib/gnbga/client";
import { getSession } from "@/lib/session";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session.gnbgaCookies) return new Response("Unauthorized", { status: 401 });

  try {
    const file = await downloadMovementsExcel(session.gnbgaCookies);
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/vnd.ms-excel",
        "Content-Disposition": `attachment; filename="ListagemMovimentos-${new Date().toISOString().slice(0, 10)}.xls"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof GnbgaSessionExpiredError) {
      return Response.redirect(new URL("/login?expired=1", request.url));
    }
    return new Response("Could not download the export from GNBGA.", { status: 502 });
  }
}
