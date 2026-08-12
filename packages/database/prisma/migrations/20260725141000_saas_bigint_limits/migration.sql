-- Support large quota caps (e.g. storage.bytes in multi-GB range)
ALTER TABLE "plan_features" ALTER COLUMN "limitValue" TYPE BIGINT;
ALTER TABLE "usage_counters" ALTER COLUMN "limitSnapshot" TYPE BIGINT;
