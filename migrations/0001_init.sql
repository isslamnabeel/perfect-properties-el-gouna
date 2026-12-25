-- Perfect Properties on Cloudflare D1: one JSON document per record.
CREATE TABLE IF NOT EXISTS records (
  ns TEXT NOT NULL,          -- property | booking | notify | chat | split | config | webhook
  id TEXT NOT NULL,
  v TEXT NOT NULL,           -- JSON
  updated_at TEXT NOT NULL,
  PRIMARY KEY (ns, id)
);
CREATE TABLE IF NOT EXISTS analytics (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  v TEXT NOT NULL            -- JSON event (no IP address stored)
);
-- Rental agreements live in migrations/0002_contracts.sql (dedicated `contracts` table).
