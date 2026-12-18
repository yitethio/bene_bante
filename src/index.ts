import dns from 'node:dns';
import 'dotenv/config';
import { createDatabase } from './db';
import { createBot } from './bot';

dns.setDefaultResultOrder('ipv4first');

async function main(): Promise<void> {
  const token = process.env.BOT_TOKEN?.trim();
  if (!token || token === 'your_telegram_bot_token_here') {
    console.error('Error: Set a valid BOT_TOKEN from @BotFather in .env before starting.');
    process.exit(1);
  }
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
    console.error('Error: BOT_TOKEN format looks invalid. Expected <bot_id>:<secret> from @BotFather.');
    process.exit(1);
  }

  const db = createDatabase(process.env.DB_PATH || './data/ledger.db');
  const bot = createBot(token, db);

  const shutdown = async () => {
    console.log('Shutting down bot...');
    await bot.stop();
    db.close();
    process.exit(0);
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  try {
    try {
      await bot.api.setMyCommands([
        { command: 'start', description: 'Welcome & friend invite link' },
        { command: 'balances', description: 'View net balances with friends' },
        { command: 'add', description: 'Quick add Be Ene / Be Ante entry' },
        { command: 'history', description: 'View last 10 entries & Tally' },
        { command: 'settle', description: 'Settle balance to 0 ETB' },
        { command: 'split', description: 'Split a hangout bill equally' },
        { command: 'cancel', description: 'Cancel current action' },
      ]);
    } catch (err) {
      console.warn(
        'Warning: could not register bot commands yet (continuing startup):',
        err instanceof Error ? err.message : err
      );
    }

    console.log('Starting Be Ene / Be Ante Telegram bot...');
    await bot.start({
      onStart: (info) => {
        console.log(`Bot @${info.username} is running.`);
      },
    });
  } catch (err) {
    db.close();
    throw err;
  }
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
