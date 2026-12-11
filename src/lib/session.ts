import "server-only";

import { getIronSession, type SessionOptions } from "iron-session";
import { io } from "next/cache";
import { cookies } from "next/headers";

export type SessionData = {
  /** Serialized GNBGA cookie jar (no password is ever stored). */
  gnbgaCookies?: string;
  displayName?: string;
  username?: string;
};

function sessionOptions(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) {
    throw new Error("SESSION_SECRET must be set (at least 32 characters). See README.");
  }
  return {
    password,
    cookieName: "gnbga_ppr_session",
    ttl: 60 * 60 * 8,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },
  };
}

export async function getSession() {
  const cookieStore = await cookies();
  // iron-session reads the current time to validate the session TTL.
  await io();
  return getIronSession<SessionData>(cookieStore, sessionOptions());
}
