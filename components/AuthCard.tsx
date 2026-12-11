export const fieldClass =
  "mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-neutral-900";
export const buttonClass =
  "w-full rounded-lg bg-neutral-900 py-2.5 text-sm font-medium text-white hover:bg-neutral-700";

export default function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-sm px-5 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-2 text-sm text-neutral-600">{subtitle}</p>}
      <div className="mt-8">{children}</div>
    </main>
  );
}

export function Alert({ tone = "error", children }: { tone?: "error" | "info" | "success"; children: React.ReactNode }) {
  const styles = {
    error: "bg-rose-50 text-rose-700",
    info: "bg-sky-50 text-sky-800",
    success: "bg-emerald-50 text-emerald-800",
  }[tone];
  return <p className={`rounded-lg px-3 py-2.5 text-sm ${styles}`}>{children}</p>;
}
