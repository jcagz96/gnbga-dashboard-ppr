"use server";

import { redirect } from "next/navigation";

import { GnbgaAuthError, login } from "@/lib/gnbga/client";
import { getSession } from "@/lib/session";

export type LoginState = { error?: string; username?: string } | undefined;

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) {
    return { error: "Please enter your GNBGA username and password.", username };
  }

  try {
    const { cookies, displayName } = await login(username, password);
    const session = await getSession();
    session.gnbgaCookies = cookies;
    session.displayName = displayName;
    session.username = username;
    await session.save();
  } catch (error) {
    if (error instanceof GnbgaAuthError) return { error: error.message, username };
    console.error("GNBGA login failed:", error instanceof Error ? error.message : error);
    return { error: "Could not reach GNBGA. Please try again in a moment.", username };
  }

  redirect("/");
}

export async function logoutAction() {
  const session = await getSession();
  session.destroy();
  redirect("/login");
}
