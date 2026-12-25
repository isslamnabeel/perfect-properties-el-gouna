-- Arabic short-term rental agreements (e-signature).
-- One JSON document per contract. ID photos and signatures are compressed
-- client-side JPEGs/PNGs stored inside `v` (D1 row limit: 2 MB).
-- Apply with: wrangler d1 migrations apply perfect-properties --remote
-- The Worker also runs CREATE TABLE IF NOT EXISTS on first request.
CREATE TABLE IF NOT EXISTS contracts (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,          -- pending | signed
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  v TEXT NOT NULL                -- JSON RentalContract
);
CREATE INDEX IF NOT EXISTS contracts_created ON contracts (created_at DESC);
CREATE INDEX IF NOT EXISTS contracts_status ON contracts (status);
