import { requireCustomer } from "@/lib/auth";
import { createTicket } from "../../actions";
import { Alert, fieldClass } from "@/components/AuthCard";

const ERRORS: Record<string, string> = {
  empty: "Please add a subject and a message.",
  order: "We couldn't find that order code on your account.",
  failed: "Couldn't create the ticket. Please try again.",
};

export default async function NewTicket({ searchParams }: { searchParams: Promise<{ order?: string; error?: string }> }) {
  const sp = await searchParams;
  await requireCustomer("/account/tickets/new");
  return (
    <main className="max-w-xl">
      <h1 className="text-2xl font-semibold tracking-tight">New support ticket</h1>
      <form action={createTicket} className="mt-6 space-y-4 rounded-2xl border border-neutral-200 bg-white p-6">
        {sp.error && <Alert>{ERRORS[sp.error] ?? ERRORS.failed}</Alert>}
        <label className="block text-sm font-medium">Topic
          <select name="kind" className={fieldClass}>
            <option value="support">Order or delivery question</option>
            <option value="payment">Payment or top-up</option>
            <option value="other">Something else</option>
          </select>
        </label>
        <label className="block text-sm font-medium">Order code <span className="font-normal text-neutral-500">(optional)</span>
          <input name="order_code" defaultValue={sp.order ?? ""} placeholder="LB-XXXX-XXXX" className={`${fieldClass} font-mono uppercase`} />
        </label>
        <label className="block text-sm font-medium">Subject
          <input name="subject" required maxLength={120} className={fieldClass} />
        </label>
        <label className="block text-sm font-medium">Message
          <textarea name="body" required rows={6} maxLength={4000} className={fieldClass} />
        </label>
        <p className="text-xs text-neutral-500">Never share your password or OTP — we will never ask for it.</p>
        <button className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-700">Send</button>
      </form>
    </main>
  );
}
