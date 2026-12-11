import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Refund & Refill Policy" };

// TEMPLATE — set your own windows and have this reviewed before launch.
export default function Refund() {
  return (
    <LegalPage title="Refund & Refill Policy">
      <h2>Refills</h2>
      <p>Packages marked with a refill guarantee (e.g. &ldquo;30-day refill&rdquo;) are covered for that many days after delivery is complete. If the count drops below what you ordered during that period, message us with your order code and we will top it back up at no charge.</p>
      <p>Refills don&apos;t apply if the account was made private, renamed, or the post was deleted, or if the drop is below the starting count plus what we delivered because of activity unrelated to your order.</p>
      <h2>Refunds</h2>
      <ul>
        <li><strong>Not started:</strong> if we cannot start your order, you get a full refund.</li>
        <li><strong>Partially delivered:</strong> if we cannot complete your order, we refund the undelivered portion.</li>
        <li><strong>Wrong link or private account:</strong> we&apos;ll try to fix it with you first; if delivery hasn&apos;t started, we can refund less any payment fees.</li>
        <li>Completed orders are not refundable; refill rules apply instead.</li>
      </ul>
      <p>Refunds go back to your original payment method where possible, or by GCash/Maya transfer.</p>
      <h2>How to request</h2>
      <p>Contact us with your order code. We reply within 1–2 business days.</p>
    </LegalPage>
  );
}
