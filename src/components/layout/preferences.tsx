"use client";

import { Bell, BellOff, Languages, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "@/i18n/provider";
import { playChime, soundPrefs } from "@/lib/notification-sound";

const noop = () => () => {};
/** True after hydration (theme is only known on the client). */
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

export function ThemeSwitcher() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { t } = useI18n();
  const mounted = useMounted();
  const Icon = !mounted ? Sun : resolvedTheme === "dark" ? Moon : Sun;

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="icon-sm" aria-label={t("layout.header.theme")}>
                  <Icon className="size-4" />
                </Button>
              }
            />
          }
        />
        <TooltipContent>{t("layout.header.theme")}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-xs">{t("layout.header.theme")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={mounted ? (theme ?? "system") : "system"} onValueChange={(v) => setTheme(String(v))}>
            <DropdownMenuRadioItem value="light" className="gap-2">
              <Sun className="size-4" /> {t("layout.header.light")}
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark" className="gap-2">
              <Moon className="size-4" /> {t("layout.header.dark")}
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system" className="gap-2">
              <Monitor className="size-4" /> {t("layout.header.system")}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One-click toggle between English and Arabic (flips the layout to RTL). */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  const next = locale === "ar" ? "en" : "ar";
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button variant="ghost" size="sm" className={className ?? "h-8 gap-1.5 px-2"} onClick={() => setLocale(next)} aria-label={t("layout.header.language")}>
            <Languages className="size-4" />
            <span className="text-xs font-semibold">{next === "ar" ? "العربية" : "English"}</span>
          </Button>
        }
      />
      <TooltipContent>{t("layout.header.language")}</TooltipContent>
    </Tooltip>
  );
}

/** Mute / unmute the new-message chime (remembered per browser). */
export function SoundToggle() {
  const { t } = useI18n();
  const muted = useSyncExternalStore(soundPrefs.subscribe, soundPrefs.isMuted, () => false);
  const label = muted ? t("layout.header.soundOff") : t("layout.header.soundOn");
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-pressed={!muted}
            onClick={() => {
              soundPrefs.setMuted(!muted);
              if (muted) playChime("message"); // preview when turning sound on
            }}
          >
            {muted ? <BellOff className="size-4 text-muted-foreground" /> : <Bell className="size-4" />}
          </Button>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
