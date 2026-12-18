# Be Ene / Be Ante

A minimal, production-ready Telegram bot for tracking shared credit/IOUs between friends in **ETB** (Ethiopian Birr).

- **በእኔ (`BE_ENE`)** — *"Credit is on me"* → I owe the friend.
- **በአንተ (`BE_ANTE`)** — *"Credit is on you"* → The friend owes me.

Every entry is automatically mirrored to both friends with an instant Telegram notification and updated net balance—no confirmation bottleneck.

## Tech Stack

- **TypeScript + Node.js**
- **[grammY](https://grammy.dev/)** Telegram bot framework
- **SQLite** via `better-sqlite3`, abstracted behind `LedgerDatabase` in [`src/db.ts`](src/db.ts) for easy migration to Postgres or Cloudflare D1
- **dotenv** for environment configuration

## Commands & Flows

- `/start` — Generate your shareable deep-link invite (`https://t.me/<bot>?start=<user_id>`). Opening a friend's link automatically pairs both accounts.
- `/balances` — View net balances for every friend (`Be Ante` / `Be Ene` / `Settled`) with inline buttons for **History** and **Quick Add**.
- `/add` — 5-second Quick Add: pick friend → tap `Be Ene` or `Be Ante` → send e.g. `250 cafe history snack` (parses amount, optional tag `Cafe`/`Snack`/`Ride`/`Loan`/`Other`, and note).
- `/history` — View the last 10 mirrored transactions + net balance with a friend, cancel the latest entry (`is_cancelled = 1`), or generate a copy-ready **Tally Message**.
- `/settle` — Log a `SETTLEMENT` entry that zeroes out the current net balance without deleting history and notifies the friend.
- `/split` — Enter a group hangout bill (e.g. `900 cafe`), select friends with inline checkboxes, optionally toggle yourself in, and press **Done** to create equal whole-ETB `BE_ANTE` entries and notify each friend.

## Setup

1. Create a bot with [@BotFather](https://t.me/BotFather) on Telegram and copy your bot token.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure environment variables:
   ```bash
   cp .env.example .env
   # Edit .env and set BOT_TOKEN=...
   ```
4. Run in development (auto-reloads on file changes):
   ```bash
   npm run dev
   ```
5. Build & run for production:
   ```bash
   npm run build
   npm start
   ```
6. Run unit tests:
   ```bash
   npm test
   ```

## Project Structure

```text
src/
  index.ts    # Entrypoint: loads env, initializes DB, registers commands & starts bot
  bot.ts      # grammY handlers, inline keyboards, notifications, and flows
  db.ts       # LedgerDatabase interface + SqliteLedgerDb (friends & transactions tables)
  ledger.ts   # Pure domain logic: mirror math, net balances, parsing, formatting
  types.ts    # Shared TypeScript interfaces and domain types
test/
  ledger.test.ts
  db.test.ts
```
# bene_bante
