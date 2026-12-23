import { PiggyBankIcon, ShieldCheckIcon } from "lucide-react";
import { Suspense } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in · PPR Dashboard" };

async function ExpiredNotice({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { expired } = await searchParams;
  if (expired !== "1") return null;
  return (
    <Alert className="mb-4">
      <AlertDescription>Your GNBGA session expired. Please sign in again.</AlertDescription>
    </Alert>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="relative flex min-h-svh items-center justify-center bg-gradient-to-br from-teal-50 via-background to-background p-6 dark:from-teal-950/40">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-teal-600 text-white">
            <PiggyBankIcon className="size-5" />
          </div>
          <CardTitle className="text-xl">PPR Dashboard</CardTitle>
          <CardDescription>
            Sign in with your GNB Gestão de Ativos credentials to load your Multireforma movements.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={null}>
            <ExpiredNotice searchParams={searchParams} />
          </Suspense>
          <LoginForm />
        </CardContent>
        <CardFooter className="gap-2 text-xs text-muted-foreground">
          <ShieldCheckIcon className="size-4 shrink-0" />
          Your password is only sent to gnbga.pt and is never stored.
        </CardFooter>
      </Card>
    </main>
  );
}
