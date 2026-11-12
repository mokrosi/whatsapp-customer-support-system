"use client";

import { ArrowRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/reui/alert";
import { Avatar } from "@/components/shared/field-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import type { Role } from "@/types/domain";

type TestAccount = { email: string; name: string; role: Role };

export function LoginForm({ testAccounts, testPassword }: { testAccounts: TestAccount[]; testPassword: string | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const { t } = useI18n();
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
    <div className="w-full max-w-sm space-y-5">
      <div>
        <h1 className="text-xl font-semibold">{t("layout.login.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("layout.login.subtitle")}</p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">{t("layout.login.email")}</Label>
          <Input id="email" type="email" dir="ltr" autoComplete="username" className="h-9" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t("layout.login.password")}</Label>
          <Input
            id="password"
            type="password"
            dir="ltr"
            autoComplete="current-password"
            className="h-9"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <Button type="submit" className="h-9 w-full gap-2" disabled={busy}>
          {busy ? t("layout.login.submitting") : t("layout.login.submit")}
          {!busy && <ArrowRight className="size-4 rtl-flip" />}
        </Button>
      </form>

      {testAccounts.length > 0 && (
        <div className="rounded-lg border bg-card p-2">
          <div className="mb-2 flex items-baseline justify-between px-1">
            <span className="text-xs font-semibold">{t("layout.login.testAccounts")}</span>
            {testPassword && (
              <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                {testPassword}
              </span>
            )}
          </div>
          <ul className="space-y-0.5">
            {testAccounts.map((a) => (
              <li key={a.email}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-start hover:bg-accent"
                  onClick={() => {
                    setEmail(a.email);
                    if (testPassword) setPassword(testPassword);
                  }}
                >
                  <Avatar name={a.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{a.name}</span>
                    <span className="block truncate font-mono text-[11px] text-muted-foreground" dir="ltr">
                      {a.email}
                    </span>
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {t(`common.role.${a.role}`)}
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
