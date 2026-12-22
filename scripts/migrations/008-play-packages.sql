-- Play packages: prepaid sessions (e.g. 10 × 1 hour valid 30 days) sold to a family and used up at check-out
-- (safe to run more than once):  sudo -u playroom psql playroom -f scripts/migrations/008-play-packages.sql
BEGIN;
-- the packages on offer (Pricing → Play packages)
CREATE TABLE IF NOT EXISTS play_packages (
  id              text PRIMARY KEY,
  name            text NOT NULL,
  sessions        integer NOT NULL CHECK (sessions > 0),
  session_minutes integer NOT NULL CHECK (session_minutes > 0),
  price           numeric(14, 2) NOT NULL,
  valid_days      integer NOT NULL CHECK (valid_days > 0),
  zone_ids        jsonb NOT NULL DEFAULT '[]',   -- play zones it can be used in; empty = every play zone
  description     text NOT NULL DEFAULT '',
  active          boolean NOT NULL DEFAULT true,
  seq             bigserial NOT NULL,
  rev             bigint NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS play_packages_rev_idx ON play_packages (rev);

-- a package a customer bought: the terms are copied in, so changing the package later doesn't change it
CREATE TABLE IF NOT EXISTS package_passes (
  id              text PRIMARY KEY,
  customer_id     text NOT NULL,
  package_id      text NOT NULL,
  name            text NOT NULL,
  sessions        integer NOT NULL CHECK (sessions > 0),
  used            integer NOT NULL DEFAULT 0 CHECK (used >= 0 AND used <= sessions),
  session_minutes integer NOT NULL CHECK (session_minutes > 0),
  zone_ids        jsonb NOT NULL DEFAULT '[]',
  price           numeric(14, 2) NOT NULL,
  method          text NOT NULL,
  purchased_at    timestamptz NOT NULL,
  expires_on      date NOT NULL,                 -- last day it can be used
  sold_by         text NOT NULL,
  seq             bigserial NOT NULL,
  rev             bigint NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS package_passes_customer_id_idx ON package_passes (customer_id);
CREATE INDEX IF NOT EXISTS package_passes_rev_idx ON package_passes (rev);

-- which package paid for a visit, and how many sessions it used
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS pass_id text;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS pass_sessions integer;
COMMIT;
