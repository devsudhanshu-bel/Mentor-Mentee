-- One row per person who connected Google Calendar. New table only: no
-- existing table is changed. The Google token is stored encrypted.
CREATE TABLE IF NOT EXISTS "google_calendar_connections" (
    "userAccountId" TEXT NOT NULL,
    "googleEmail" TEXT NOT NULL,
    "refreshTokenEnc" TEXT NOT NULL,
    "calendarId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "syncPending" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "google_calendar_connections_pkey" PRIMARY KEY ("userAccountId"),
    CONSTRAINT "google_calendar_connections_userAccountId_fkey"
        FOREIGN KEY ("userAccountId") REFERENCES "user_accounts"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "google_calendar_connections_status_syncPending_idx"
    ON "google_calendar_connections" ("status", "syncPending");

-- Same as the other tables: no access except for the owner.
ALTER TABLE "google_calendar_connections" ENABLE ROW LEVEL SECURITY;
