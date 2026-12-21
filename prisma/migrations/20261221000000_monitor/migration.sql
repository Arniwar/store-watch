-- CreateTable
CREATE TABLE "NotificationDelivery" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "observedAppId" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextRetryAt" DATETIME NOT NULL,
    "acceptedAt" DATETIME,
    CONSTRAINT "NotificationDelivery_observedAppId_fkey" FOREIGN KEY ("observedAppId") REFERENCES "ObservedApp" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "NotificationDelivery_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "NotificationSubscription" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ObservedApp" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "store" TEXT NOT NULL,
    "appId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT,
    "version" TEXT,
    "versionUpdatedAt" DATETIME,
    "lastVersionDetectedAt" DATETIME,
    "fastUntil" DATETIME,
    "lastAttempt" DATETIME,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "lastChecked" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nextCheck" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'active',
    "checkInterval" INTEGER NOT NULL DEFAULT 360,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ObservedApp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ObservedApp" ("appId", "checkInterval", "createdAt", "icon", "id", "lastChecked", "name", "nextCheck", "status", "store", "updatedAt", "userId", "version", "versionUpdatedAt") SELECT "appId", "checkInterval", "createdAt", "icon", "id", "lastChecked", "name", "nextCheck", "status", "store", "updatedAt", "userId", "version", "versionUpdatedAt" FROM "ObservedApp";
DROP TABLE "ObservedApp";
ALTER TABLE "new_ObservedApp" RENAME TO "ObservedApp";
CREATE INDEX "ObservedApp_nextCheck_idx" ON "ObservedApp"("nextCheck");
CREATE UNIQUE INDEX "ObservedApp_userId_store_appId_key" ON "ObservedApp"("userId", "store", "appId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "NotificationDelivery_status_nextRetryAt_idx" ON "NotificationDelivery"("status", "nextRetryAt");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationDelivery_observedAppId_subscriptionId_version_key" ON "NotificationDelivery"("observedAppId", "subscriptionId", "version");

UPDATE "ObservedApp" SET "status"='active', "checkInterval"=360 WHERE "status"='update_sent';
UPDATE "ObservedApp" SET "version"=NULL WHERE "version"='N/A';
