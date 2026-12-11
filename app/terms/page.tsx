import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of Service" };

// TEMPLATE — have this reviewed before launch.
export default function Terms() {
  return (
    <LegalPage title="Terms of Service">
      <p>By placing an order on {SITE_NAME} you agree to these terms.</p>
      <h2>1. The service</h2>
      <p>We deliver social media engagement (followers, likes, views, members and similar) to the public link you provide. Delivery times shown on each package are estimates, not guarantees.</p>
      <h2>2. Your responsibilities</h2>
      <ul>
        <li>The link must be correct and the account or post must stay public until delivery is complete.</li>
        <li>Do not change your username, delete the post, or place overlapping orders for the same link with other providers while an order is running.</li>
        <li>You are responsible for complying with the rules of the platform you are boosting.</li>
      </ul>
      <h2>3. No account access</h2>
      <p>We never ask for passwords, OTPs or login access. Anyone asking for these in our name is not us.</p>
      <h2>4. Platform changes</h2>
      <p>Social platforms may remove engagement at any time. We do not guarantee that delivered engagement will remain permanently. Packages with a refill period are covered by our Refund &amp; Refill Policy.</p>
      <h2>5. Payments</h2>
      <p>Prices are in Philippine pesos. Payments are processed by PayMongo. An order starts only after payment is confirmed.</p>
      <h2>6. Limitation of liability</h2>
      <p>Our liability for any order is limited to the amount paid for that order.</p>
      <h2>7. Contact</h2>
      <p>Questions about an order? Reach us through the contact link on this site and include your order code.</p>
    </LegalPage>
  );
}
