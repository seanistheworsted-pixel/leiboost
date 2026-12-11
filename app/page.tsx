import Link from "next/link";
import { db } from "@/lib/supabase";
import PackageCard, { type Pkg } from "@/components/PackageCard";

export const dynamic = "force-dynamic";

type Platform = { id: number; slug: string; name: string; packages: Pkg[] };

async function getCatalogue(): Promise<Platform[]> {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set — add them in Vercel → Settings → Environment Variables, then redeploy.");
    return [];
  }
  const { data, error } = await db()
    .from("platforms")
    .select("id, slug, name, packages(slug, name, qty, price_php, delivery_note, refill_days, sort_order, active)")
    .eq("active", true)
    .eq("packages.active", true)
    .order("sort_order");
  if (error) {
    console.error(error);
    return [];
  }
  return (data as Platform[])
    .map((p) => ({ ...p, packages: [...p.packages].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)) }))
    .filter((p) => p.packages.length > 0);
}

export default async function Home() {
  const platforms = await getCatalogue();

  return (
    <main>
      <section className="border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <p className="text-xs font-medium tracking-[0.2em] text-brand">SOCIAL MEDIA BOOST</p>
          <h1 className="mt-4 max-w-2xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Followers, likes and views — <span className="text-brand">no password needed.</span>
          </h1>
          <p className="mt-5 max-w-xl text-neutral-600">
            Pick a service, paste your link, and pay with GCash, Maya or QR Ph — or top up your wallet once and order in one click. Every order is tracked, with refills on eligible services.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#packages" className="rounded-lg bg-neutral-900 px-5 py-3 text-sm font-medium text-white hover:bg-neutral-700">
              See packages
            </a>
            <Link href="/signup" className="rounded-lg border border-neutral-300 px-5 py-3 text-sm font-medium hover:border-neutral-900">
              Create free account
            </Link>
          </div>
          <ol className="mt-12 grid gap-4 text-sm sm:grid-cols-3">
            {[
              ["1", "Choose a package", "TikTok, Instagram, Facebook, YouTube or Telegram."],
              ["2", "Paste your public link", "Your account must be public. We never ask for passwords."],
              ["3", "Pay & track", "Pay per order, or from your wallet. Follow progress and request refills from your account."],
            ].map(([n, t, d]) => (
              <li key={n} className="rounded-xl border border-neutral-200 p-4">
                <span className="text-xs font-semibold text-brand">STEP {n}</span>
                <p className="mt-1 font-medium">{t}</p>
                <p className="mt-1 text-neutral-500">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="packages" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-14">
        {platforms.length > 0 && (
          <nav className="mb-10 flex flex-wrap gap-2">
            {platforms.map((p) => (
              <a key={p.id} href={`#${p.slug}`}
                 className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-sm hover:border-neutral-900">
                {p.name}
              </a>
            ))}
          </nav>
        )}

        {platforms.length === 0 && (
          <p className="rounded-xl border border-dashed border-neutral-300 p-10 text-center text-neutral-500">
            No packages available right now. Please check back soon.
          </p>
        )}

        <div className="space-y-14">
          {platforms.map((p) => (
            <div key={p.id} id={p.slug} className="scroll-mt-20">
              <h2 className="mb-5 text-xl font-semibold">{p.name}</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {p.packages.map((pkg) => <PackageCard key={pkg.slug} pkg={pkg} />)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
