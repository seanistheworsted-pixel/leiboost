import Link from "next/link";
import { SITE_NAME, SUPPORT_URL, SUPPORT_LABEL } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-neutral-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 text-sm text-neutral-600 sm:grid-cols-3">
        <div>
          <p className="font-semibold text-neutral-900">{SITE_NAME}</p>
          <p className="mt-2 max-w-xs">
            We never ask for your password or OTP. All we need is the public link to your profile or post.
          </p>
        </div>
        <div className="space-y-2">
          <Link href="/track" className="block hover:text-neutral-900">Track an order</Link>
          <Link href="/terms" className="block hover:text-neutral-900">Terms of Service</Link>
          <Link href="/refund" className="block hover:text-neutral-900">Refund &amp; Refill Policy</Link>
          <Link href="/privacy" className="block hover:text-neutral-900">Privacy Policy</Link>
        </div>
        <div className="space-y-2">
          {SUPPORT_URL && (
            <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="block hover:text-neutral-900">
              {SUPPORT_LABEL}
            </a>
          )}
          <p className="text-xs text-neutral-500">
            Not affiliated with TikTok, Meta, Google or Telegram.
          </p>
          <p className="text-xs text-neutral-500">© {new Date().getFullYear()} {SITE_NAME}</p>
        </div>
      </div>
    </footer>
  );
}
