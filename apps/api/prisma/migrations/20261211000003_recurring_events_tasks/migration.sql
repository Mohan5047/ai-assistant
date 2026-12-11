-- CreateEnum
CREATE TYPE "RecurrenceFrequency" AS ENUM ('NONE', 'DAILY', 'WEEKLY', 'MONTHLY');

-- AlterTable events
ALTER TABLE "events"
ADD COLUMN "recurrence_frequency" "RecurrenceFrequency" NOT NULL DEFAULT 'NONE',
ADD COLUMN "recurrence_interval" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "recurrence_end_date" TIMESTAMP(3),
ADD COLUMN "recurrence_series_id" UUID;

-- AlterTable tasks
ALTER TABLE "tasks"
ADD COLUMN "recurrence_frequency" "RecurrenceFrequency" NOT NULL DEFAULT 'NONE',
ADD COLUMN "recurrence_interval" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "recurrence_end_date" TIMESTAMP(3),
ADD COLUMN "recurrence_series_id" UUID;

-- CreateIndex
CREATE INDEX "events_user_id_recurrence_series_id_idx" ON "events"("user_id", "recurrence_series_id");
CREATE INDEX "tasks_user_id_recurrence_series_id_idx" ON "tasks"("user_id", "recurrence_series_id");
