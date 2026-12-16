const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

function openDatabase(configuredPath = './data/middleman.sqlite') {
  const dbPath = configuredPath === ':memory:'
    ? configuredPath
    : path.resolve(process.cwd(), configuredPath);

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS negotiations (
      code TEXT PRIMARY KEY,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL UNIQUE,
      creator_id TEXT NOT NULL,
      participant_id TEXT,
      seller_id TEXT,
      buyer_id TEXT,
      category TEXT NOT NULL,
      pix_key TEXT,
      vulcanopay_pix_key TEXT,
      amount_cents INTEGER,
      fee_cents INTEGER,
      status TEXT NOT NULL DEFAULT 'created',
      staff_message_id TEXT,
      payment_message_id TEXT,
      confirmation_message_id TEXT,
      paid_at INTEGER,
      final_message_id TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS confirmations (
      code TEXT NOT NULL,
      user_id TEXT NOT NULL,
      confirmed_at INTEGER NOT NULL,
      PRIMARY KEY (code, user_id),
      FOREIGN KEY (code) REFERENCES negotiations(code) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_negotiations_status ON negotiations(status);
    CREATE INDEX IF NOT EXISTS idx_negotiations_staff_message ON negotiations(staff_message_id);
  `);

  return db;
}

module.exports = { openDatabase };
