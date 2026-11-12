"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/reui/alert";
import { api } from "@/lib/api";

type TestAccount = { email: string; name: string; role: string };

export function LoginForm({ testAccounts, testPassword }: { testAccounts: TestAccount[]; testPassword: string | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/api/auth/login", { email, password });
      router.replace(params.get("next") || "/inbox");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <form onSubmit={submit} className="space-y-4 rounded-md border bg-background p-6">
        <div>
          <h1 className="text-base font-semibold">Sign in</h1>
          <p className="text-xs text-muted-foreground">Staff access to the WhatsApp support desk.</p>
        </div>
        {error && (
          <Alert variant="invert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      {testAccounts.length > 0 && (
        <div className="mt-4 rounded-md border border-dashed p-3">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Prototype accounts</span>
            {testPassword && <span className="font-mono text-[11px]">pw: {testPassword}</span>}
          </div>
          <ul className="divide-y">
            {testAccounts.map((a) => (
              <li key={a.email}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 py-1.5 text-left text-xs hover:bg-muted"
                  onClick={() => {
                    setEmail(a.email);
                    if (testPassword) setPassword(testPassword);
                  }}
                >
                  <span className="truncate">{a.name}</span>
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                    {a.role} · {a.email}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
