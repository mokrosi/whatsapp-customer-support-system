import { DepartmentModel } from "@/server/models/department.model";
import { defaultGreeting, greetingReply } from "./ai/greetings";
import { TicketModel, type TicketRow } from "@/server/models/ticket.model";
import { postMessage } from "./outbound.service";
import { customerText, localized, SettingsService, type Lang } from "./settings.service";
import { TicketService } from "./ticket.service";

/**
 * First-contact welcome: greets the customer in their language and offers a
 * numbered menu (one line per department + "Ask a question").
 *
 * Tappable WhatsApp buttons need the official Business API; through WhatsApp
 * Web (Baileys) they are dropped, so the menu is numbered text. Customers can
 * reply with the number, the department name, or just type their question.
 */

type MenuOption = { key: string; label: string; kind: "department" | "ask"; slug?: string };

const KEYCAPS = ["0️⃣", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];
const keycap = (n: number) => KEYCAPS[n] ?? `${n}.`;

const MENU_WORDS = /^(menu|main menu|options|start|القائمة|قائمة|الخيارات|ابدأ|0)$/i;
const ASK_WORDS = /\b(question|ask|faq|info|inquiry|enquiry)\b|سؤال|استفسار|أسأل|اسأل|معلومات/i;

const toWestern = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

async function buildOptions(lang: Lang): Promise<MenuOption[]> {
  const { messaging } = await SettingsService.get();
  const departments = await DepartmentModel.list();
  const options: MenuOption[] = departments.map((d, i) => ({
    key: String(i + 1),
    label: lang === "ar" ? d.nameAr || d.name : d.name,
    kind: "department",
    slug: d.slug,
  }));
  options.push({ key: String(options.length + 1), label: localized(messaging, "askQuestionLabel", lang), kind: "ask" });
  return options;
}

export const WelcomeService = {
  async isEnabled() {
    const { messaging, ai } = await SettingsService.get();
    return messaging.welcomeEnabled && !ai.killSwitch;
  },

  /** Send the greeting + numbered menu and wait for the customer's choice. */
  async send(ticket: TicketRow, lang: Lang, customerMessage?: string) {
    const settings = await SettingsService.get();
    const options = await buildOptions(lang);
    // Return the customer's greeting in kind ("السلام عليكم" → "وعليكم السلام…").
    const mirrored = greetingReply(customerMessage, lang);
    const template = localized(settings.messaging, "welcomeMessage", lang);
    let intro = customerText(settings, "welcomeMessage", lang, {
      ticket: ticket.id,
      greeting: mirrored ?? defaultGreeting(lang),
    });
    // Older saved texts have no {{greeting}} slot: put the reply on its own first line.
    if (mirrored && !template.includes("{{greeting}}")) intro = `${mirrored}\n${intro}`;
    const hint = customerText(settings, "menuHint", lang);
    // Stored transcript / text fallback: the numbered menu.
    const body = [intro, "", hint, ...options.map((o) => `${keycap(Number(o.key))} ${o.label}`)].join("\n");
    // WhatsApp buttons: same text without the numbered lines; the options become tappable.
    const interactive =
      settings.messaging.menuStyle === "buttons"
        ? {
            body: `${intro}\n\n${hint}`,
            buttonText: localized(settings.messaging, "menuButtonLabel", lang),
            options: options.map((o) => ({ id: o.key, title: o.label })),
          }
        : undefined;

    await TicketModel.update(ticket.id, { botState: { stage: "menu", lang }, aiFailedAttempts: 0 });
    await postMessage({
      ticketId: ticket.id,
      body,
      senderType: "ai",
      meta: { event: "menu", options: options.map(({ key, label }) => ({ key, label })) },
      interactive,
    });
  },

  isMenuRequest(text: string) {
    return MENU_WORDS.test(toWestern(text.trim()));
  },

  /**
   * Interpret a reply while the menu is open. Returns true when handled
   * (routed to a department or switched to Q&A); false lets the AI answer.
   */
  async handleReply(ticket: TicketRow, text: string): Promise<boolean> {
    const lang: Lang = ticket.botState?.lang ?? "en";
    const options = await buildOptions(lang);
    const reply = toWestern(text).trim();
    const lower = reply.toLowerCase();

    const byNumber = reply.match(/^\D{0,3}(\d{1,2})\D{0,3}$/);
    const choice =
      (byNumber && options.find((o) => o.key === byNumber[1])) ||
      (await (async () => {
        // Department named in either language ("billing", "الفواتير").
        const departments = await DepartmentModel.list();
        const hit = departments.find(
          (d) =>
            lower.includes(d.name.toLowerCase()) ||
            (d.nameAr && reply.includes(d.nameAr)) ||
            lower === d.slug,
        );
        return hit ? options.find((o) => o.slug === hit.slug) : undefined;
      })()) ||
      (ASK_WORDS.test(reply) && reply.split(/\s+/).length <= 4 ? options.find((o) => o.kind === "ask") : undefined);

    if (!choice) {
      // Free text: treat it as a question and let the AI take it from here.
      await TicketModel.update(ticket.id, { botState: { stage: "faq", lang } });
      return false;
    }

    if (choice.kind === "ask") {
      const settings = await SettingsService.get();
      await TicketModel.update(ticket.id, { botState: { stage: "faq", lang } });
      await postMessage({ ticketId: ticket.id, body: customerText(settings, "faqPrompt", lang), senderType: "ai" });
      return true;
    }

    await TicketModel.update(ticket.id, { botState: { lang } });
    await TicketService.escalate(ticket.id, "menu_selection", { departmentSlug: choice.slug });
    return true;
  },
};
