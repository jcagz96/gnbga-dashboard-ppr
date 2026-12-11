"use client";

import { useActionState } from "react";
import { Loader2Icon, LockIcon } from "lucide-react";

import { loginAction } from "@/app/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);

  return (
    <form action={action} className="grid gap-4">
      {state?.error ? (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-2">
        <Label htmlFor="username">GNBGA username</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          defaultValue={state?.username}
          required
          autoFocus
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <Button type="submit" size="lg" disabled={pending} className="mt-2">
        {pending ? <Loader2Icon className="animate-spin" /> : <LockIcon />}
        {pending ? "Signing in to GNBGA…" : "Sign in"}
      </Button>
    </form>
  );
}
