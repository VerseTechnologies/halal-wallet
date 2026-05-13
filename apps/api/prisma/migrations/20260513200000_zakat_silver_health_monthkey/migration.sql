-- Add silver price to ZakatState (silver units now contribute price * grams).
ALTER TABLE "ZakatState"
  ADD COLUMN "silverPriceMillimesPerGram" BIGINT NOT NULL DEFAULT 3500;

-- Health score snapshot becomes one-per-month per user.
-- Step 1: add `monthKey` populated from existing `asOf` so we can apply the
-- uniqueness constraint without losing rows.
ALTER TABLE "HealthScoreSnapshot"
  ADD COLUMN "monthKey" TEXT;

UPDATE "HealthScoreSnapshot"
SET "monthKey" = to_char("asOf" AT TIME ZONE 'UTC', 'YYYY-MM')
WHERE "monthKey" IS NULL;

-- Deduplicate: keep the most recent snapshot per (user, monthKey).
DELETE FROM "HealthScoreSnapshot" h
WHERE EXISTS (
  SELECT 1
  FROM "HealthScoreSnapshot" h2
  WHERE h2."userId" = h."userId"
    AND h2."monthKey" = h."monthKey"
    AND (h2."asOf" > h."asOf" OR (h2."asOf" = h."asOf" AND h2."id" > h."id"))
);

ALTER TABLE "HealthScoreSnapshot"
  ALTER COLUMN "monthKey" SET NOT NULL;

CREATE UNIQUE INDEX "HealthScoreSnapshot_userId_monthKey_key"
  ON "HealthScoreSnapshot"("userId", "monthKey");
