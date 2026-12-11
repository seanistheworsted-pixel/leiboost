export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "LeiBoost";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const SUPPORT_URL = process.env.NEXT_PUBLIC_SUPPORT_URL || "";
export const SUPPORT_LABEL = process.env.NEXT_PUBLIC_SUPPORT_LABEL || "Message us";

export const peso = (n: number) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 }).format(n);

export const num = (n: number) => n.toLocaleString("en-PH");

export const STATUS_LABEL: Record<string, string> = {
  pending: "Waiting for payment",
  paid: "Paid — queued",
  processing: "In progress",
  completed: "Completed",
  partial: "Partially delivered",
  failed: "Failed",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

export const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  paid: "bg-sky-50 text-sky-800 ring-sky-200",
  processing: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  completed: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  partial: "bg-orange-50 text-orange-800 ring-orange-200",
  failed: "bg-rose-50 text-rose-800 ring-rose-200",
  refunded: "bg-neutral-100 text-neutral-700 ring-neutral-200",
  cancelled: "bg-neutral-100 text-neutral-700 ring-neutral-200",
};

export const ORDER_STATUSES = Object.keys(STATUS_LABEL);

export const MIN_TOPUP = Number(process.env.MIN_TOPUP || 100);
export const MAX_TOPUP = Number(process.env.MAX_TOPUP || 50000);
export const TOPUP_PRESETS = [100, 300, 500, 1000, 2000, 5000];

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }) : "—";

export const TICKET_STATUS: Record<string, string> = { open: "Open", answered: "Answered", closed: "Closed" };
export const LEDGER_LABEL: Record<string, string> = { topup: "Top-up", order: "Order", refund: "Refund", adjustment: "Adjustment" };
