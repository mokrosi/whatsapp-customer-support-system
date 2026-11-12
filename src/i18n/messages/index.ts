import { common as arCommon } from "./ar/common";
import { dashboard as arDashboard } from "./ar/dashboard";
import { inbox as arInbox } from "./ar/inbox";
import { knowledge as arKnowledge } from "./ar/knowledge";
import { layout as arLayout } from "./ar/layout";
import { orders as arOrders } from "./ar/orders";
import { quickReplies as arQuickReplies } from "./ar/quickReplies";
import { settings as arSettings } from "./ar/settings";
import { simulator as arSimulator } from "./ar/simulator";
import { tickets as arTickets } from "./ar/tickets";
import { common } from "./en/common";
import { dashboard } from "./en/dashboard";
import { inbox } from "./en/inbox";
import { knowledge } from "./en/knowledge";
import { layout } from "./en/layout";
import { orders } from "./en/orders";
import { quickReplies } from "./en/quickReplies";
import { settings } from "./en/settings";
import { simulator } from "./en/simulator";
import { tickets } from "./en/tickets";

/** One namespace per feature folder, so areas can be translated independently. */
export const en = { common, layout, inbox, tickets, dashboard, settings, simulator, quickReplies, knowledge, orders };
export type Messages = typeof en;

export const ar: Messages = {
  common: arCommon,
  layout: arLayout,
  inbox: arInbox,
  tickets: arTickets,
  dashboard: arDashboard,
  settings: arSettings,
  simulator: arSimulator,
  quickReplies: arQuickReplies,
  knowledge: arKnowledge,
  orders: arOrders,
};
