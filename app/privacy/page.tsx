import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy Policy" };

// TEMPLATE — align with the Data Privacy Act of 2012 (RA 10173) and have this reviewed before launch.
export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>{SITE_NAME} collects only what it needs to fulfil your order.</p>
      <h2>What we collect</h2>
      <ul>
        <li>The public link you want boosted.</li>
        <li>Your email address or mobile number, to contact you about your order.</li>
        <li>Payment confirmation details from PayMongo (we never see or store your card, GCash or Maya credentials).</li>
      </ul>
      <h2>How we use it</h2>
      <p>To process and deliver your order, provide support and refills, and keep records required by law. We don&apos;t sell your information or use it for unrelated marketing.</p>
      <h2>Who we share it with</h2>
      <p>PayMongo (payments), our hosting and database providers, and the service providers that deliver your order (they receive only the public link and quantity).</p>
      <h2>Retention</h2>
      <p>Order records are kept for as long as needed for support, refunds and legal or tax requirements.</p>
      <h2>Your rights</h2>
      <p>Under the Data Privacy Act of 2012 you may request access to, correction of, or deletion of your personal data. Contact us with your order code to make a request.</p>
    </LegalPage>
  );
}
