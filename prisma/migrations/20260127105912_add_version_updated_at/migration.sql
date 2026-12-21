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
    "versionUpdatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastChecked" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nextCheck" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'active',
    "checkInterval" INTEGER NOT NULL DEFAULT 360,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ObservedApp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ObservedApp" ("appId", "checkInterval", "createdAt", "icon", "id", "lastChecked", "name", "nextCheck", "status", "store", "updatedAt", "userId", "version") SELECT "appId", "checkInterval", "createdAt", "icon", "id", "lastChecked", "name", "nextCheck", "status", "store", "updatedAt", "userId", "version" FROM "ObservedApp";
DROP TABLE "ObservedApp";
ALTER TABLE "new_ObservedApp" RENAME TO "ObservedApp";
CREATE UNIQUE INDEX "ObservedApp_userId_store_appId_key" ON "ObservedApp"("userId", "store", "appId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
