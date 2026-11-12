import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import { env } from "@/server/config/env";
import type { Role, StaffStatus } from "@/types/domain";
import { db } from "./client";
import {
  customers,
  departments,
  kbArticles,
  kbCategories,
  messages,
  orders,
  quickReplies,
  ticketEvents,
  tickets,
  userDepartments,
  users,
} from "./schema";

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

/** Populates an empty database with the demo team, orders, KB and tickets. */
export async function seedIfEmpty() {
  const [{ n }] = await db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(users);
  if (n > 0) return false;
  await seed();
  return true;
}

async function seed() {
  const hash = await bcrypt.hash(env.seedPassword, 10);

  await db.transaction(async (tx) => {
    // ── Departments ──────────────────────────────────────────────
    const depts = await tx
      .insert(departments)
      .values([
        { slug: "orders", name: "Orders & Delivery", nameAr: "الطلبات والتوصيل", description: "Order tracking, shipping delays, delivery addresses", sortOrder: 1 },
        { slug: "billing", name: "Billing & Accounts", nameAr: "الفواتير والحسابات", description: "Invoices, payments, refunds", sortOrder: 2 },
        { slug: "it", name: "IT & Technical Support", nameAr: "الدعم الفني وتقنية المعلومات", description: "Technical bugs and account access", sortOrder: 3 },
        { slug: "general", name: "General / Reception", nameAr: "الاستقبال / عام", description: "Unclear or uncategorised topics (fallback queue)", isFallback: true, sortOrder: 4 },
      ])
      .returning();
    const dept = Object.fromEntries(depts.map((d) => [d.slug, d.id])) as Record<string, number>;

    // ── Staff: admin + supervisor + 5 agents ─────────────────────
    const staff = await tx
      .insert(users)
      .values([
        { name: "System Admin", email: "admin@support.test", role: "admin", title: "Administrator", status: "offline" },
        { name: "Huda Al-Balushi", email: "huda@support.test", role: "supervisor", title: "Support Supervisor", status: "available" },
        { name: "Ahmed Al-Rashdi", email: "ahmed@support.test", role: "agent", title: "Orders Agent", status: "available" },
        { name: "Maryam Al-Hinai", email: "maryam@support.test", role: "agent", title: "Orders Agent", status: "available" },
        { name: "Salim Al-Kindi", email: "salim@support.test", role: "agent", title: "Billing Agent", status: "away" },
        { name: "Fatma Al-Lawati", email: "fatma@support.test", role: "agent", title: "IT Support Agent", status: "available" },
        { name: "Yousuf Al-Harthy", email: "yousuf@support.test", role: "agent", title: "Reception Agent", status: "available" },
      ].map((u) => ({ ...u, role: u.role as Role, status: u.status as StaffStatus, passwordHash: hash })))
      .returning();
    const u = Object.fromEntries(staff.map((s) => [s.email.split("@")[0], s.id])) as Record<string, number>;

    await tx.insert(userDepartments).values([
      { userId: u.ahmed, departmentId: dept.orders },
      { userId: u.maryam, departmentId: dept.orders },
      { userId: u.salim, departmentId: dept.billing },
      { userId: u.fatma, departmentId: dept.it },
      { userId: u.yousuf, departmentId: dept.general },
    ]);

    // ── Mock order system ────────────────────────────────────────
    await tx.insert(orders).values([
      { orderNumber: "ORD-1041", customerPhone: "96890000001", customerName: "Khalid Al-Busaidi", status: "Delivered", eta: null, total: "42.500", deliveryAddress: "Way 3021, Al Khuwair, Muscat", items: [{ name: "Wireless Headphones", qty: 1, price: 42.5 }], placedAt: minutesAgo(60 * 24 * 9) },
      { orderNumber: "ORD-1042", customerPhone: "96890000001", customerName: "Khalid Al-Busaidi", status: "Out for delivery", eta: "Today before 6:00 PM", total: "18.900", deliveryAddress: "Way 3021, Al Khuwair, Muscat", items: [{ name: "Phone Case", qty: 2, price: 4.5 }, { name: "USB-C Charger", qty: 1, price: 9.9 }], placedAt: minutesAgo(60 * 26) },
      { orderNumber: "ORD-1043", customerPhone: "96890000002", customerName: "Aisha Al-Maskari", status: "Processing", eta: "2–3 working days", total: "129.000", deliveryAddress: "Building 12, Al Hail North, Seeb", items: [{ name: "Air Fryer XL", qty: 1, price: 129 }], placedAt: minutesAgo(60 * 5) },
      { orderNumber: "ORD-1044", customerPhone: "96890000003", customerName: "Nasser Al-Siyabi", status: "Shipped", eta: "Tomorrow", total: "65.250", deliveryAddress: "Sohar Industrial Area, Sohar", items: [{ name: "Office Chair", qty: 1, price: 65.25 }], placedAt: minutesAgo(60 * 48) },
      { orderNumber: "ORD-1045", customerPhone: "96890000004", customerName: "Laila Al-Farsi", status: "Delayed — awaiting courier", eta: "Rescheduling", total: "23.400", deliveryAddress: "Nizwa Souq Street, Nizwa", items: [{ name: "Bedsheet Set", qty: 2, price: 11.7 }], placedAt: minutesAgo(60 * 24 * 4) },
      { orderNumber: "ORD-1046", customerPhone: "96890000005", customerName: "Saeed Al-Amri", status: "Cancelled — refund pending", eta: null, total: "310.000", deliveryAddress: "Salalah Gardens, Salalah", items: [{ name: "55\" Smart TV", qty: 1, price: 310 }], placedAt: minutesAgo(60 * 24 * 6) },
    ]);

    // ── Simulated customers (usable from the Simulator page) ─────
    const cust = await tx
      .insert(customers)
      .values([
        { phone: "96890000001", name: "Khalid Al-Busaidi", isSimulated: true },
        { phone: "96890000002", name: "Aisha Al-Maskari", isSimulated: true },
        { phone: "96890000003", name: "Nasser Al-Siyabi", isSimulated: true },
        { phone: "96890000004", name: "Laila Al-Farsi", isSimulated: true },
        { phone: "96890000005", name: "Saeed Al-Amri", isSimulated: true },
        { phone: "96890000009", name: "Walk-in Tester", isSimulated: true },
      ])
      .returning();
    const c = Object.fromEntries(cust.map((x) => [x.phone.slice(-1), x.id])) as Record<string, number>;

    // ── Sample ticket 1: AI chatting live ────────────────────────
    const [t1] = await tx
      .insert(tickets)
      .values({ customerId: c["2"], status: "bot_active", subject: "Where is my air fryer order?", lastCustomerMessageAt: minutesAgo(2), lastMessageAt: minutesAgo(1), lastMessagePreview: "It is being prepared at our warehouse…", createdAt: minutesAgo(6) })
      .returning();
    await tx.insert(messages).values([
      { ticketId: t1.id, senderType: "customer", body: "Hi, where is my air fryer order?", waMessageId: "seed-1-1", createdAt: minutesAgo(6) },
      { ticketId: t1.id, senderType: "ai", body: "Hi Aisha! I can see order ORD-1043 (1 x Air Fryer XL) on your number. It is currently being processed and should arrive in 2–3 working days.", deliveryStatus: "simulated", createdAt: minutesAgo(5) },
      { ticketId: t1.id, senderType: "customer", body: "Can it come before the weekend?", waMessageId: "seed-1-2", createdAt: minutesAgo(2) },
      { ticketId: t1.id, senderType: "ai", body: "It is being prepared at our warehouse. Orders in Seeb usually arrive within 2–3 working days, so it should reach you before the weekend.", deliveryStatus: "simulated", createdAt: minutesAgo(1) },
    ]);
    await tx.insert(ticketEvents).values({ ticketId: t1.id, type: "created", createdAt: minutesAgo(6) });

    // ── Sample ticket 2: queued in Billing (agent is away) ───────
    const [t2] = await tx
      .insert(tickets)
      .values({
        customerId: c["4"], status: "queued", departmentId: dept.billing, subject: "Charged twice for ORD-1045",
        escalationReason: "complaint", escalatedAt: minutesAgo(12), queuedAt: minutesAgo(12),
        handoffSummary: { wants: "Refund for a duplicate card charge on a delayed order", orderNumber: "ORD-1045", reason: "Complaint, refund or upset customer" },
        lastCustomerMessageAt: minutesAgo(13), lastMessageAt: minutesAgo(12), lastMessagePreview: "I'm connecting you with a member of our team…", unreadCount: 2, createdAt: minutesAgo(18),
      })
      .returning();
    await tx.insert(messages).values([
      { ticketId: t2.id, senderType: "customer", body: "My order ORD-1045 is late again and I see two charges on my card.", waMessageId: "seed-2-1", createdAt: minutesAgo(18) },
      { ticketId: t2.id, senderType: "ai", body: "I'm sorry about the delay. ORD-1045 is waiting for the courier and is being rescheduled.", deliveryStatus: "simulated", createdAt: minutesAgo(17) },
      { ticketId: t2.id, senderType: "customer", body: "This is unacceptable. I want a refund for the double charge.", waMessageId: "seed-2-2", createdAt: minutesAgo(13) },
      { ticketId: t2.id, kind: "event", senderType: "system", body: "Escalated to Billing & Accounts: Complaint, refund or upset customer", meta: { event: "escalated", vars: { department: "Billing & Accounts", departmentSlug: "billing", reason: "complaint", note: null } }, createdAt: minutesAgo(12) },
      { ticketId: t2.id, senderType: "system", body: "I'm connecting you with a member of our team. Please hold on — they will reply here shortly.", deliveryStatus: "simulated", createdAt: minutesAgo(12) },
    ]);
    await tx.insert(ticketEvents).values([
      { ticketId: t2.id, type: "created", createdAt: minutesAgo(18) },
      { ticketId: t2.id, type: "escalated", data: { reason: "complaint", department: "billing" }, createdAt: minutesAgo(12) },
      { ticketId: t2.id, type: "queued", data: { departmentId: dept.billing }, createdAt: minutesAgo(12) },
    ]);

    // ── Sample ticket 3: open with Ahmed, internal note ──────────
    const [t3] = await tx
      .insert(tickets)
      .values({
        customerId: c["1"], status: "open", departmentId: dept.orders, assignedTo: u.ahmed, subject: "Change delivery address for ORD-1042",
        escalationReason: "customer_request", escalatedAt: minutesAgo(30), assignedAt: minutesAgo(29), firstAssignedAt: minutesAgo(29), humanInvolved: true,
        handoffSummary: { wants: "Change the delivery address of an order already out for delivery", orderNumber: "ORD-1042", reason: "Customer asked for a human" },
        lastCustomerMessageAt: minutesAgo(25), lastMessageAt: minutesAgo(20), lastMessagePreview: "Let me check with the driver now…", createdAt: minutesAgo(34),
      })
      .returning();
    await tx.update(users).set({ lastAssignedAt: minutesAgo(29) }).where(sql`id = ${u.ahmed}`);
    await tx.insert(messages).values([
      { ticketId: t3.id, senderType: "customer", body: "Hello, my order ORD-1042 is out for delivery but I'm not at home. Can I change the address to my office?", waMessageId: "seed-3-1", createdAt: minutesAgo(34) },
      { ticketId: t3.id, senderType: "ai", body: "I can see ORD-1042 is out for delivery today before 6:00 PM. Address changes for orders already with the driver need a team member.", deliveryStatus: "simulated", createdAt: minutesAgo(33) },
      { ticketId: t3.id, senderType: "customer", body: "OK please let me talk to someone", waMessageId: "seed-3-2", createdAt: minutesAgo(31) },
      { ticketId: t3.id, kind: "event", senderType: "system", body: "Escalated to Orders & Delivery: Customer asked for a human", meta: { event: "escalated", vars: { department: "Orders & Delivery", departmentSlug: "orders", reason: "customer_request", note: null } }, createdAt: minutesAgo(30) },
      { ticketId: t3.id, senderType: "staff", senderUserId: u.ahmed, body: "Hi Khalid, this is Ahmed. Please send me the office address and I'll update the driver.", deliveryStatus: "simulated", createdAt: minutesAgo(28) },
      { ticketId: t3.id, senderType: "customer", body: "Bank Muscat building, 4th floor, CBD Ruwi.", waMessageId: "seed-3-3", createdAt: minutesAgo(25) },
      { ticketId: t3.id, kind: "internal_note", senderType: "staff", senderUserId: u.ahmed, body: "Driver route is Ruwi after 3 PM — called dispatch, waiting for confirmation before promising the customer.", createdAt: minutesAgo(22) },
      { ticketId: t3.id, senderType: "staff", senderUserId: u.ahmed, body: "Let me check with the driver now, I'll confirm in a few minutes.", deliveryStatus: "simulated", createdAt: minutesAgo(20) },
    ]);
    await tx.insert(ticketEvents).values([
      { ticketId: t3.id, type: "created", createdAt: minutesAgo(34) },
      { ticketId: t3.id, type: "escalated", data: { reason: "customer_request", department: "orders" }, createdAt: minutesAgo(30) },
      { ticketId: t3.id, type: "assigned", data: { userId: u.ahmed, via: "auto" }, createdAt: minutesAgo(29) },
    ]);

    // ── Quick replies & 24h templates ────────────────────────────
    await tx.insert(quickReplies).values([
      { kind: "quick_reply", shortcut: "hello", title: "Greeting", body: "Hello! Thank you for contacting us. How can I help you today?" },
      { kind: "quick_reply", shortcut: "bank", title: "Bank transfer details", body: "Bank: Bank Muscat\nAccount name: Demo Store LLC\nIBAN: OM00 0000 0000 0000 0000 000\nPlease send the transfer receipt here after payment." },
      { kind: "quick_reply", shortcut: "returns", title: "Return policy", body: "You can return unused items within 14 days of delivery with the original receipt. Refunds are processed to the original payment method within 5–7 working days." },
      { kind: "quick_reply", shortcut: "location", title: "Store location", body: "Our showroom is in Al Khuwair, Muscat (next to the Al Khuwair roundabout). Google Maps: https://maps.google.com/?q=Al+Khuwair+Muscat" },
      { kind: "quick_reply", shortcut: "delay", title: "Delivery delay apology", body: "I'm sorry for the delay. I've escalated your order with our delivery partner and will update you as soon as I hear back." },
      { kind: "quick_reply", shortcut: "thanks", title: "Closing thanks", body: "Thank you for your patience. Is there anything else I can help you with?" },
      { kind: "template", shortcut: "followup", title: "Follow-up on your request", body: "Hello, this is a follow-up from our support team about your recent request. Please reply to this message to continue the conversation." },
      { kind: "template", shortcut: "order-update", title: "Order update available", body: "Hello, we have an update about your order. Please reply to this message and our team will share the details." },
      { kind: "template", shortcut: "feedback", title: "Feedback request", body: "Hello, we recently helped you with a request. Reply with a number from 1 to 5 to rate our service." },
    ]);

    // ── Knowledge base ───────────────────────────────────────────
    const kbCats = await tx
      .insert(kbCategories)
      .values([
        { name: "Company", nameAr: "عن الشركة", description: "Who we are, hours and locations", sortOrder: 1 },
        { name: "Delivery", nameAr: "التوصيل", description: "Delivery areas, times and address changes", sortOrder: 2 },
        { name: "Payments", nameAr: "المدفوعات", description: "Payment methods and instalments", sortOrder: 3 },
        { name: "Returns", nameAr: "الإرجاع والاستبدال", description: "Returns, exchanges and refunds", sortOrder: 4 },
        { name: "Warranty", nameAr: "الضمان", description: "Warranty terms and claims", sortOrder: 5 },
        { name: "Accounts", nameAr: "الحسابات", description: "Website accounts and sign-in", sortOrder: 6 },
      ])
      .returning();
    const catId = Object.fromEntries(kbCats.map((c) => [c.name, c.id])) as Record<string, number>;
    const kbSeed: (Omit<typeof kbArticles.$inferInsert, "categoryId">)[] = [
      { category: "Company", title: "About the company", alwaysInclude: true, content: "Demo Store is an electronics and home appliances retailer in Oman with online ordering and home delivery. (Sample content — edit in Knowledge Base.)" },
      { category: "Company", title: "Working hours", alwaysInclude: true, content: "Customer support works Sunday to Thursday, 8:00 AM to 5:00 PM (Oman time). Showroom: Saturday to Thursday 10:00 AM to 10:00 PM, Friday 4:00 PM to 10:00 PM." },
      { category: "Company", title: "Store location", content: "Main showroom: Al Khuwair, Muscat, next to the Al Khuwair roundabout. Free customer parking. Second branch: Sohar, Falaj Al Qabail." },
      { category: "Delivery", title: "Delivery areas and times", content: "Muscat and Seeb: 1–2 working days. Other governorates (Sohar, Nizwa, Sur, Salalah): 2–4 working days. Delivery is free for orders above 20 OMR, otherwise 1.500 OMR. Large appliances are delivered with a fixed time slot." },
      { category: "Delivery", title: "Changing a delivery address", content: "Address changes are possible until the order is shipped. Once an order is out for delivery, a support agent must contact the driver — the assistant cannot change it." },
      { category: "Returns", title: "Returns and exchanges", content: "Unused items can be returned within 14 days of delivery with the receipt. Opened electronics can be exchanged only for manufacturing defects. Refunds go back to the original payment method within 5–7 working days." },
      { category: "Payments", title: "Payment methods", content: "We accept debit/credit cards (Visa, Mastercard), Apple Pay, bank transfer and cash on delivery (up to 200 OMR). Instalment plans are available for orders above 100 OMR through partner banks." },
      { category: "Warranty", title: "Warranty", content: "All electronics include a 1-year manufacturer warranty. Large appliances include 2 years. Keep your invoice; warranty claims are handled by the IT & Technical Support team." },
      { category: "Accounts", title: "Website account and login", content: "Customers can reset their website password from the 'Forgot password' link. OTP codes expire after 5 minutes. For account lockouts the IT support team can help." },
    ];
    await tx.insert(kbArticles).values(kbSeed.map((a) => ({ ...a, categoryId: catId[a.category!] })));
  });
}
