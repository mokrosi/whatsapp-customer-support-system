# UI guidelines

Back-office tool for agents on long shifts: calm, compact, information first.
Colour tokens live in `src/app/globals.css` and stay as they are.

## Do

- **Compact density.** Page header `px-5 py-3`, card/panel padding `p-3`, table cells `px-3 py-2`, list rows `py-2`, avatars `size-7` (lists) / `size-8` (headers). Body text 13px, secondary 12px, captions 11px.
- **Status = coloured dot + text** (`StatusDot`, `TicketStatusBadge`). Text uses the tone's `-fg` colour; no background, no border.
- **Plain metadata.** Departments, roles, outcomes, order states, counts are plain text (`text-muted-foreground`), separated by `·` when inline.
- **Icons only where they carry meaning**: buttons, nav items, inline state hints. Plain 16px icon, `text-muted-foreground`, never inside a coloured square.
- **Cards**: `rounded-lg border bg-card`, no shadow unless it floats (menus, dialogs, sticky bars).
- **One primary action per view**; other actions `outline` or `ghost`.
- **Numbers**: `tabular-nums`; ids, phones, emails, URLs in `dir="ltr"`.
- **RTL**: logical utilities only (`ms/me`, `ps/pe`, `start/end`, `text-start`, `border-s/e`); directional icons get `rtl-flip`.
- **Copy**: keep helper/description text short and useful (one line).

## Don't

- Decorative icon tiles (coloured rounded squares around icons) in page headers, stat cards, section lists, panel titles or empty states.
- Pills for everything. Allowed pill-shaped elements: the unread counter and toggle/segmented controls only.
- Marketing panels, taglines, feature lists, illustrations.
- Gradients, glows, sparkle icons, pulsing decoration (a pulse is allowed only on a live-AI status dot).
- Uppercase tracking-wide micro labels.
