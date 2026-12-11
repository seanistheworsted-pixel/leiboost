import { fmtDate } from "@/lib/site";

export type Msg = { id: number; author: "customer" | "admin"; body: string; created_at: string };

export default function TicketThread({ messages, viewer }: { messages: Msg[]; viewer: "customer" | "admin" }) {
  return (
    <ol className="space-y-3">
      {messages.map((m) => {
        const mine = m.author === viewer;
        return (
          <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${mine ? "bg-neutral-900 text-white" : "border border-neutral-200 bg-white"}`}>
              <p className={`mb-1 text-[11px] ${mine ? "text-neutral-300" : "text-neutral-500"}`}>
                {m.author === "admin" ? "Support" : viewer === "admin" ? "Customer" : "You"} · {fmtDate(m.created_at)}
              </p>
              <p className="whitespace-pre-wrap">{m.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
