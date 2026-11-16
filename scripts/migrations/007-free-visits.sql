-- Free visits: a ticket checked in and out as usual but never charged, with no income recorded
-- (safe to run more than once):  sudo -u playroom psql playroom -f scripts/migrations/007-free-visits.sql
BEGIN;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS complimentary boolean NOT NULL DEFAULT false;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS comp_note text;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS waived numeric(14, 2);
-- the administrator role gets the new permission (the owner always has everything); other roles via Users → Roles
UPDATE roles SET permissions = array_append(permissions, 'tickets.free') WHERE id = 'admin' AND NOT ('tickets.free' = ANY(permissions));
COMMIT;
