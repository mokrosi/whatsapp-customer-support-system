/**
 * Make an AI reply read well on a phone: WhatsApp formatting instead of
 * Markdown, bullets on their own lines, and long single blocks broken into
 * short paragraphs.
 */
export function formatForWhatsApp(input: string): string {
  let text = input.replace(/\r\n/g, "\n").trim();

  // Markdown → WhatsApp: **bold** → *bold*, headings → bold line, list markers → •
  text = text
    .replace(/\*\*(.+?)\*\*/g, "*$1*")
    .replace(/__(.+?)__/g, "_$1_")
    .replace(/^#{1,6}\s*(.+)$/gm, "*$1*")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/^\s*(\d+)[.)]\s+/gm, "$1. ");

  // Inline bullets ("… • item • item" or "… - item - item") → one per line.
  text = text.replace(/\s+•\s+/g, "\n• ");
  if ((text.match(/\s-\s/g) ?? []).length >= 2) text = text.replace(/\s+-\s+/g, "\n• ");

  // One long block with no line breaks → paragraphs of ~2 sentences.
  if (!text.includes("\n") && text.length > 140) {
    // Split only where punctuation is followed by a space, so "ebid.om" or "8.30" stay intact.
    const sentences = text.split(/(?<=[.!?؟])\s+/).map((x) => x.trim()).filter(Boolean);
    const paragraphs: string[] = [];
    for (let i = 0; i < sentences.length; i += 2) paragraphs.push(sentences.slice(i, i + 2).join(" "));
    text = paragraphs.join("\n\n");
  }

  // Tidy spacing: no more than one blank line, no trailing spaces.
  return text
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The reply says "I'm transferring you…" — the AI must then really hand over. */
export function claimsTransfer(text: string) {
  return /(سأحوّلك|سأحولك|ساحولك|بحوّلك|بحولك|احولك|أحولك|أحوّلك|تحويلك|بوصلك|أوصلك|اوصلك|transferring you|transfer you|connect(?:ing)? you (?:with|to)|hand(?:ing)? you over|pass(?:ing)? you to)/i.test(
    text,
  );
}
