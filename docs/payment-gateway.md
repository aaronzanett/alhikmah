# Payment gateway

Online payments (PSB registration fees, santri bills, savings deposits and pocket-money top-ups) go through one
provider-agnostic layer.
The app currently runs on the **sandbox** provider. It looks real (VA numbers, QRIS codes, payment codes)
but charges nothing. Connecting a real gateway (Midtrans, Xendit, Duitku, Tripay, iPaymu, …) means writing
**one adapter file** and changing `.env`. The UI, database and business rules stay as they are.

## How it fits together

```
Browser (PaymentFlow)                 API server                               Gateway
─────────────────────                 ──────────                               ───────
choose channel ── POST /payments/intents ──▶ resolvePayable(): amount from DB
                                             provider.createCharge() ─────────▶ create VA / QR
             ◀── VA no. / QR / code ────────  payment_intents row (pending)
poll GET /payments/intents/:id                                                   payer pays
                                             POST /payments/webhooks/:provider ◀─ notification
                                             verifyWebhook → parseWebhook
                                             payment_events (dedupe) → changeStatus(paid)
                                               ├─ registrations.paymentStatus = "Lunas"
                                               ├─ bills.status = "Lunas", paidAt
                                               ├─ savings: deposit added to the santri's account
                                               ├─ pocket_accounts.balance += amount, pocket_txs "Top Up"
                                               └─ payments ledger row (Admin › Pembayaran)
```

| Piece | File |
|---|---|
| Channels, statuses, shared types | `src/lib/payments/channels.ts` |
| Amount rules (registration fee, service fee) | `src/lib/payments/amounts.ts` |
| Adapter contract | `server/payments/provider.ts` |
| Adapters + registry | `server/payments/providers/` |
| Business logic (intents, status changes, webhooks) | `server/payments/service.ts` |
| HTTP routes | `server/payments/routes.ts` |
| Tables | `payment_intents`, `payment_events` (`server/db/schema.ts`, migrations `0002_payments.sql`, `0003_payment_purposes.sql`) |
| Payer UI | `src/components/payments/PaymentFlow.tsx` (registration form step 6, Portal › Tagihan); `TopUpDialog.tsx` (Portal › Tabungan, Portal › Uang saku) |
| Admin UI | `src/components/payments/GatewayPanel.tsx` (Admin › Pembayaran) |

### Channels

| Type | Codes |
|---|---|
| Virtual Account | `va_bca`, `va_bni`, `va_bri`, `va_mandiri`, `va_bsi`, `va_permata` |
| QRIS | `qris` |
| E-wallet | `gopay`, `ovo`, `dana`, `shopeepay`, `linkaja` |
| Retail | `alfamart`, `indomaret` |
| Manual bank transfer | `transfer_manual` (handled by the app; a treasurer verifies it) |

The committee picks which channels are offered, how long a charge stays payable, who pays the service fee,
and the bank accounts for manual transfer under **Admin › Pembayaran › Pengaturan gateway**
(the `payment_settings` collection). API keys never go there. They live only in the server `.env`.

### Purposes

| Purpose | Reference | Amount | Order id | When paid |
|---|---|---|---|---|
| `registration` | registration id | from `psb_fee_config` | `PSB-…` | registration "Lunas" |
| `bill` | bill id | the bill's `total` | `TGH-…` | bill "Lunas" |
| `savings` | santri NIS | chosen by the wali, Rp 10.000–5.000.000 | `TAB-…` | deposit added to `savings` |
| `pocket_topup` | santri NIS | chosen by the wali, Rp 10.000–5.000.000 | `SAKU-…` | card balance raised, "Top Up" in `pocket_txs` |

### Rules the layer enforces

- **The amount always comes from the server.** Registration fees come from `psb_fee_config` plus the program.
  Bills use the bill's `total`. Savings and top-ups take the payer's amount, checked against the limits above.
  The browser's figure is only a preview.
- **Who may pay:**
  - Registration fees can be paid without an account, but the caller must send the guardian's phone number.
  - A bill can be paid only by the wali/santri of that NIS, or by finance staff of that branch.
  - Savings deposits and top-ups only by the wali/santri of that NIS, and only if the santri has a savings
    account / pocket card.
- **One payable charge per record.** Choosing another channel cancels the open one, and a paid record refuses
  new charges.
- **Allowed status changes:** `pending → paid | failed | expired | cancelled | review`, and `review → paid | pending`.
  "Paid" is final. A late "paid" notification still wins over expired/cancelled, because the money did arrive.
  Balances are credited in the same transaction as the change to "paid", so they are credited exactly once.
- **Webhooks:**
  - The signature is checked first; failures get a 403.
  - Each event is stored once in `payment_events`, so replays do nothing.
  - A payment for less than the amount due is not marked paid.
- **Expiry** is checked lazily whenever a payment is read or a new one is created.

## Connecting a real gateway

1. **Write the adapter.** Create `server/payments/providers/<name>.ts` and export a function that returns a
   `PaymentProvider` (see `provider.ts`; `sandbox.ts` is a complete example):
   - `supports(channel)`: which channel codes the gateway offers. Map `channel.issuer` (`bca`, `gopay`, …)
     to the gateway's own codes.
   - `createCharge(req)`: call the gateway's "create charge / invoice / VA" API with `req.orderId`,
     `req.amount` and `req.expiresAt`. Return the gateway's id as `providerRef` and fill `instructions`:
     - `vaNumber` and `bankName` for VA
     - `qrString` for QRIS (the EMV payload; the UI renders the QR)
     - `deeplink` and/or `checkoutUrl` for e-wallets
     - `paymentCode` for retail
     - `steps` for the payer's guide
   - `verifyWebhook({ headers, rawBody })`: check the gateway's signature or callback token with
     `crypto.timingSafeEqual`. Examples:
     - Midtrans: SHA-512 of `order_id + status_code + gross_amount + serverKey`
     - Xendit: the `x-callback-token` header
     - Tripay: HMAC-SHA256 of the raw body
   - `parseWebhook(req)`: map the gateway's status to `paid | failed | expired | cancelled | pending`.
     Return a stable `eventId` (the gateway's notification id, or a hash of the body).
   - Optional:
     - `webhookResponse` if the gateway expects a specific reply body
     - `cancelCharge` to void a VA/QR when the payer switches method
     - `fetchStatus` to recover from missed webhooks
2. **Register it** in `server/payments/providers/index.ts`:
   `midtrans: (cfg) => midtransProvider(cfg),`
3. **Configure `.env`** (see `.env.example`):
   ```
   PAYMENT_PROVIDER=midtrans
   PAYMENT_MODE=sandbox            # the gateway's test environment first
   PAYMENT_MERCHANT_ID=...
   PAYMENT_CLIENT_KEY=...
   PAYMENT_SERVER_KEY=...
   PAYMENT_WEBHOOK_SECRET=...      # required in production
   PUBLIC_API_URL=https://<your-domain>/api
   ```
4. **Register the webhook URL** in the gateway dashboard:
   `https://<your-domain>/api/payments/webhooks/<provider>`. The API prints it on start-up. The route skips the
   app's CSRF/JSON checks because gateways call it server-to-server, and the signature check protects it instead.
5. **Test in the gateway's sandbox:**
   - Pay a VA, a QRIS and an e-wallet charge with the gateway's simulator.
   - Confirm that the registration or bill becomes "Lunas" and that the row appears in Admin › Pembayaran.
   - Then switch `PAYMENT_MODE=production` and use the live keys.

Once a real provider is active, the "simulate" buttons and endpoint are switched off automatically
(`provider.simulated === false`).

## API reference

| Method & path | Who | Purpose |
|---|---|---|
| `GET /api/payments/config` | anyone | Enabled channels, provider label, sandbox flag |
| `POST /api/payments/intents` | see rules above | `{ purpose: "registration" \| "bill" \| "savings" \| "pocket_topup", referenceId, method, verify?, amount? }` |
| `GET /api/payments/intents/:id` | holder of the id | Status and instructions (the UUID is unguessable) |
| `POST /api/payments/intents/:id/cancel` | holder of the id | Cancel a pending charge |
| `POST /api/payments/intents/:id/confirm` | holder of the id | Manual transfer: "I have transferred" → `review` |
| `POST /api/payments/intents/:id/verify` | `payments.manage` | `{ approve }`: accept (→ paid) or reject (→ pending) a manual transfer |
| `POST /api/payments/intents/:id/simulate` | sandbox only | `{ result: "paid" \| "failed" \| "expired" }`, sent through the real webhook path |
| `GET /api/payments/intents?status=review` | `payments.view` | Payments waiting for staff |
| `POST /api/payments/webhooks/:provider` | the gateway | Notifications (signature-checked) |
| `POST /api/payments/registration-lookup` | anyone (rate-limited) | `{ referenceId, verify }`: finds an unpaid PSB registration by number + guardian phone, so the fee can be paid later ("Lanjutkan pembayaran" on /registration, or `/registration?bayar=<id>`) |

Tests: `server/payments/sandbox.test.ts` (unit) and the `payments` block in `server/app.test.ts` (API, needs
`TEST_DATABASE_URL`).
