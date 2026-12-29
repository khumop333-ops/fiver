# ShiftSA / [APP_NAME]

A two-sided South African micro-gig marketplace with Paystack ZAR checkout, an
internal escrow ledger, ID verification, private deal rooms, disputes, and EFT
payouts.

## Run locally

1. Copy `.env.example` to `.env` and set a strong `SESSION_SECRET`.
2. Install and initialise the embedded database:

   ```bash
   npm install
   npm run db:push
   npm run db:seed
   ```

3. Start the app:

   ```bash
   npm run dev
   ```

The default database is `data/app.db` (SQLite via Drizzle + better-sqlite3).
No Python or second ORM is used. For a hosted production database, configure a
Postgres driver in `src/lib/db/index.ts` while keeping the same Drizzle schema.

### Demo accounts

The seed uses password `Demo123!` for all accounts:

- `admin@shiftsa.test` — admin console at `/admin`
- `buyer1@shiftsa.test`, `buyer2@shiftsa.test` — buyer flows
- `worker1@shiftsa.test`, `worker2@shiftsa.test` — verified worker flows

### Payments

Leave `PAYSTACK_SECRET_KEY` empty to use the explicitly labelled development
mock. The mock calls the same `confirmDeposit` path as the signed Paystack
webhook. Set a sandbox/live secret key to initialize real Paystack checkout.
The webhook at `/api/webhooks/paystack` verifies `x-paystack-signature` using
HMAC-SHA512 over the raw request body before confirming a deposit.

### Configuration

- `APP_NAME` changes the displayed product name (ShiftSA, MzansiCrew, KasiTrust, …).
- `CATEGORIES` and `DEFAULT_VERTICAL` in `src/lib/config.ts` change the vertical labels.
- Money is stored as integer ZAR cents and formatted only through `src/lib/money.ts`.

### Security and privacy

- Server actions and API routes check the signed session and current database role.
- `gigs.address`, buyer phone, completion PIN, ID documents, and bank details are
  field-level protected in the query layer.
- Uploaded files are stored outside the public folder and served through an
  authorised `/api/files/[id]` route.
- Escrow release is conditional on the expected gig state and runs in one
  transaction with wallet credit and ledger rows.
