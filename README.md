# LeiBoost v2 — social media boost panel

Customers buy followers, likes and views for TikTok, Instagram, Facebook, YouTube and Telegram.
They can **order as a guest** (pay per order through PayMongo), or **create an account**, top up a
**wallet**, and order in one click. Accounts also get order history, refill requests and support tickets.
Orders go to an upstream SMM panel, either automatically through its API or launched by an admin.

**Stack:** Next.js 16 · TypeScript · Tailwind · Supabase (Postgres + Auth) · PayMongo Checkout · Vercel

---

## How money moves

```
GUEST   pick service → /checkout → PayMongo → webhook marks order PAID ─┐
                                                                         ├→ admin "Send to provider"
ACCOUNT Add funds → PayMongo → webhook credits wallet                    │   (or AUTO_FULFIL=true)
        pick service → "Pay from wallet" → order PAID ───────────────────┘          ↓
                                                     provider delivers → status sync (cron)
                                                     Partial / Cancelled → unused part refunded to wallet
```

**The wallet can't be overspent.** No balance number is ever stored. A balance is the sum of the
customer's `wallet_entries` (top-ups +, orders −, refunds +, admin adjustments ±). All money changes run
inside Postgres functions (`place_wallet_order`, `credit_topup`, `refund_order_to_wallet`,
`adjust_balance`) that lock the customer first, so two requests for the same customer run one after
the other. Test result: 20 orders sent at the same moment against a ₱500 balance → exactly 3 went through, balance ₱53.

## Setup

### 1. Supabase
1. Create a **new** project (region: Singapore).
2. SQL Editor → paste all of `supabase/schema.sql` → Run.
3. **Authentication → URL Configuration:** set Site URL to your domain, and add
   `https://YOURDOMAIN/auth/confirm` (plus `http://localhost:3000/auth/confirm` for dev) to Redirect URLs.
4. **Authentication → Providers → Email:** keep "Confirm email" on (recommended).
   Supabase's built-in email sender is rate-limited. Before launch, set up custom SMTP (Resend, Brevo, etc.) under Authentication → Emails.
5. Project Settings → API: copy the URL, the **anon/publishable** key and the **service_role/secret** key.

### 2. PayMongo
Developers → API Keys: copy the secret key. Then create a webhook at `https://YOURDOMAIN/api/webhooks/paymongo`
for the event **`checkout_session.payment.paid`** and copy its secret. That one webhook handles both orders and top-ups.

### 3. Environment variables
Copy `.env.example` → `.env.local` (and into Vercel). Every variable is explained in the file.

### 4. Deploy
Push to GitHub → import into Vercel → add the env variables → deploy → add your domain.

### 5. Upstream provider (optional, but recommended)
1. Set `UPSTREAM_API_URL` and `UPSTREAM_API_KEY`. Most panels use the standard "API v2" format that `lib/upstream.ts` speaks.
   Check your provider's docs.
2. In **/admin → Packages**, fill in each package's **Provider svc ID** with your provider's service ID.
3. Choose how orders are sent:
   - `AUTO_FULFIL=false`: an admin clicks **Send to provider** on each paid order.
   - `AUTO_FULFIL=true`: paid orders are sent automatically. If the provider rejects one, it goes back to "Paid — queued" with the error in its log.
4. **Status sync:** `/api/cron/sync` checks orders that are in progress, marks them Completed, Partial or Cancelled, and
   refunds the undelivered part to the customer's wallet. Guest orders are flagged for a manual refund instead. Run it every 10–15 minutes:
   - Vercel **Hobby** only allows a cron once a day (`vercel.json` is set to daily). For every 15 minutes, use a free
     external cron such as cron-job.org: `GET https://YOURDOMAIN/api/cron/sync` with header
     `Authorization: Bearer <CRON_SECRET>`.
   - Vercel **Pro:** change the schedule in `vercel.json` to `*/15 * * * *`.
   - There's also a **Sync provider statuses now** button on the admin dashboard.

### 6. Test in PayMongo test mode
- [ ] Sign up → confirm the email → log in → the header shows ₱0
- [ ] Add funds ₱500 (test GCash) → the wallet shows ₱500, and the history shows the top-up
- [ ] Resend that webhook from PayMongo → the balance is still ₱500
- [ ] Buy a ₱149 package from the wallet → balance ₱351, order shows "Paid — queued"
- [ ] Try a package that costs more than your balance → you're asked to "Add ₱X to continue", and after topping up you return to checkout
- [ ] Guest checkout in a private window still works
- [ ] Admin: send the order to the provider (or set In progress), then Completed → the customer can **Request refill**
- [ ] Admin: refund part of the order to the wallet → it appears in the customer's history
- [ ] Customer opens a ticket → the admin replies → the customer sees the reply
- [ ] `curl -X POST https://YOURDOMAIN/api/webhooks/paymongo -H 'paymongo-signature: t=1,te=x,li=' -d '{}'` → 401
- [ ] `/api/cron/sync` without the header → 401

## Admin (`/admin`)
- **Orders:** opens on paid orders waiting to launch. The dashboard shows today's takings and your provider balance. In each order you can send it to the provider, mark it paid manually, change its status, **refund to wallet** (in full or in part), and add notes.
- **Customers:** search customers and see their balance, wallet history, orders, top-ups and tickets.
  You can **adjust the balance** (credit or debit, with a reason the customer sees), credit a top-up they paid outside PayMongo, or **put the account on hold**.
- **Tickets:** open, answered and closed tickets. Refill tickets have a **Request refill at provider** button.
- **Packages:** prices, quantities, refill days, provider service IDs, and whether each package is live.

## Customer area (`/account`)
Overview (balance, active orders, open tickets) · Add funds (preset amounts, wallet history) · Orders (with
start count and remaining) · Refill requests within the refill window · Support tickets · Change password.

## Before launch
- [ ] Set real prices (2–4× your provider cost) and fill in provider service IDs
- [ ] Set up custom SMTP in Supabase so signup and reset emails arrive reliably
- [ ] Have Terms, Refund and Privacy reviewed (`app/terms`, `app/refund`, `app/privacy`). Add a line saying wallet balances aren't refundable as cash, if that's your policy
- [ ] Set `NEXT_PUBLIC_SUPPORT_URL`
- [ ] Keep a manual GCash/QR Ph backup ready in case PayMongo puts your account on hold. You can credit those payments with **Adjust balance**

## Security
- The service role key is only used in server files (`server-only` guard). The anon key is used only for login.
- Every table has RLS turned on with no policies, and the money functions and balance view can't be called with the public key.
- Webhooks are verified (HMAC-SHA256), checked against the amount and checkout session, and applied only once. If the database is briefly down, the webhook returns 500 so PayMongo retries.
- Sending to the provider "claims" the order first, so it can't be placed twice. Status sync finalises an order only once.
- The admin session is a signed httpOnly cookie. Customer sessions are refreshed by `proxy.ts`.

## Tests
`npm test` covers link and contact validation, order codes, webhook signatures, provider status mapping,
refund calculation and the refill window. The wallet functions were tested against Postgres 16, including 20 orders sent at once.

## Project map
```
app/
  page.tsx, checkout/[slug]        storefront + checkout (guest form or wallet)
  login, signup, forgot-password   customer auth (+ auth/confirm for email links)
  account/                         overview, funds, orders, tickets, password, actions.ts
  order/[code], track              public order tracking (no personal data)
  api/orders                       guest order + PayMongo session
  api/webhooks/paymongo            pays orders (LB-…) and credits top-ups (TOP-…)
  api/cron/sync                    provider status sync + auto refunds
  admin/                           orders, customers, tickets, packages, actions.ts
lib/  auth · supabase · paymongo · upstream · fulfil · sync · orders · refill · validate · orderCode · site
proxy.ts                           keeps customer sessions fresh
supabase/schema.sql                tables, money functions, RLS, seed data
```
