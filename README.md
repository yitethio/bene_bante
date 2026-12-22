# Be Ene / Be Ante

A minimal, serverless Telegram bot for tracking shared credit/IOUs between friends in **ETB** (Ethiopian Birr), built with **grammY** on **Cloudflare Workers + Cloudflare D1**.

- **በእኔ (`BE_ENE`)** — *"Credit is on me"* → I owe the friend.
- **በአንተ (`BE_ANTE`)** — *"Credit is on you"* → The friend owes me.

Every entry is automatically mirrored to both friends with an instant Telegram notification and updated net balance—no confirmation bottleneck.

## Commands & Flows

- `/start` — Generate your shareable deep-link invite (`https://t.me/<bot>?start=<user_id>`). Opening a friend's link automatically links both accounts.
- `/balances` — View net balances for every friend (`Be Ante` / `Be Ene` / `Settled`) with inline buttons for **History** and **Quick Add**.
- `/add` — 5-second Quick Add: pick friend → tap `Be Ene` or `Be Ante` → reply with `<amount> [tag] [note]` (e.g. `250 cafe history snack`), save to D1, and ping the friend immediately.
- `/history` — View the last 10 mirrored transactions + net balance, mark the latest entry as cancelled (`is_cancelled = 1`), or generate a copy-ready **Tally Message**.
- `/settle` — Log a `SETTLEMENT` entry that zeroes out the balance without deleting history and notifies the friend.
- `/split` — Enter a group hangout bill (e.g. `900 cafe`), toggle friends via inline checkboxes, and tap **Done** to create equal whole-ETB `BE_ANTE` entries and notify each friend.

## Deploy to Cloudflare Workers + D1

Install dependencies first:

```bash
npm install
```

1. **Create the D1 database** and copy the returned `database_id` into [`wrangler.toml`](wrangler.toml):

   ```bash
   npx wrangler d1 create be-ene-db
   ```

2. **Apply `schema.sql` remotely**:

   ```bash
   npx wrangler d1 execute be-ene-db --remote --file=./schema.sql
   ```

   *(Or use `npm run db:init` once `database_id` is set in `wrangler.toml`.)*

3. **Set the Telegram bot secret** (from `@BotFather`):

   ```bash
   npx wrangler secret put BOT_TOKEN
   ```

4. **Deploy the Worker**:

   ```bash
   npx wrangler deploy
   ```

5. **Register the Telegram webhook URL** (replace `<BOT_TOKEN>` and `<YOUR_SUBDOMAIN>`):

   ```bash
   curl "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=https://be-ene-bot.<YOUR_SUBDOMAIN>.workers.dev"
   ```

   Visiting `https://be-ene-bot.<YOUR_SUBDOMAIN>.workers.dev` in a browser (`GET`) returns `200 OK` (`Be Ene / Be Ante bot is running.`).

## Local Development & Tests

Create `.dev.vars` for local Wrangler secrets:

```text
BOT_TOKEN=your_telegram_bot_token_here
```

Initialize the local D1 database and start the Worker locally:

```bash
npm run db:init:local
npm run dev
```

Run typechecking and unit tests:

```bash
npm run typecheck
npm test
```

## Project Structure

```text
wrangler.toml   # Cloudflare Worker & D1 binding config
schema.sql      # D1 SQLite schema (friends, transactions, user_state)
src/
  index.ts      # Worker fetch handler + webhookCallback(bot, "cloudflare-mod")
  bot.ts        # grammY handlers, inline keyboards, notifications (grammy/web)
  db.ts         # Async D1LedgerDb queries & stateless user_state persistence
  ledger.ts     # Pure domain logic: mirror math, net balances, parsing, formatting
  miniapp/      # Telegram Mini App page: index.ts (markup), styles.ts (CSS), client.ts (browser code)
  types.ts      # Env binding interface & shared TypeScript domain types
test/
  db.test.ts
  ledger.test.ts
  miniapp.test.ts
```
