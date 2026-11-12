import type { BusinessHoursSettings } from "@/types/settings";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_NAMES_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function localParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    day: DAY_NAMES.indexOf(get("weekday")),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};

export const BusinessHoursService = {
  isOpen(cfg: BusinessHoursSettings, at = new Date()) {
    const { day, minutes } = localParts(at, cfg.timezone);
    const d = cfg.days[day];
    if (!d?.enabled) return false;
    return minutes >= toMinutes(d.open) && minutes < toMinutes(d.close);
  },

  /** Human readable summary, e.g. "Sun–Thu 08:00–17:00". */
  describe(cfg: BusinessHoursSettings, lang: "en" | "ar" = "en") {
    const names = lang === "ar" ? DAY_NAMES_AR : DAY_NAMES;
    const groups: { from: number; to: number; open: string; close: string }[] = [];
    cfg.days.forEach((d, i) => {
      if (!d.enabled) return;
      const last = groups.at(-1);
      if (last && last.to === i - 1 && last.open === d.open && last.close === d.close) last.to = i;
      else groups.push({ from: i, to: i, open: d.open, close: d.close });
    });
    if (!groups.length) return lang === "ar" ? "بموعد مسبق" : "by appointment";
    return groups
      .map((g) =>
        lang === "ar"
          ? `${names[g.from]}${g.to !== g.from ? " إلى " + names[g.to] : ""} من ${g.open} إلى ${g.close}`
          : `${names[g.from]}${g.to !== g.from ? "–" + names[g.to] : ""} ${g.open}–${g.close}`,
      )
      .join(lang === "ar" ? "، " : ", ");
  },
};
