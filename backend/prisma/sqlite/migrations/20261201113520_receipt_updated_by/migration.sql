-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Receipt" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "receiptNo" INTEGER NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "subtotal" DECIMAL NOT NULL,
    "discount" DECIMAL NOT NULL DEFAULT 0,
    "total" DECIMAL NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "amountReceived" DECIMAL NOT NULL,
    "changeGiven" DECIMAL NOT NULL,
    "customerName" TEXT,
    "settingsSnapshot" TEXT NOT NULL,
    "createdById" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedById" INTEGER,
    "updatedAt" DATETIME,
    "voidedAt" DATETIME,
    CONSTRAINT "Receipt_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Receipt_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Receipt" ("amountReceived", "changeGiven", "createdAt", "createdById", "customerName", "discount", "id", "idempotencyKey", "paymentMethod", "receiptNo", "settingsSnapshot", "subtotal", "total", "voidedAt") SELECT "amountReceived", "changeGiven", "createdAt", "createdById", "customerName", "discount", "id", "idempotencyKey", "paymentMethod", "receiptNo", "settingsSnapshot", "subtotal", "total", "voidedAt" FROM "Receipt";
DROP TABLE "Receipt";
ALTER TABLE "new_Receipt" RENAME TO "Receipt";
CREATE UNIQUE INDEX "Receipt_receiptNo_key" ON "Receipt"("receiptNo");
CREATE UNIQUE INDEX "Receipt_idempotencyKey_key" ON "Receipt"("idempotencyKey");
CREATE INDEX "Receipt_createdAt_idx" ON "Receipt"("createdAt");
CREATE INDEX "Receipt_createdById_idx" ON "Receipt"("createdById");
CREATE INDEX "Receipt_updatedById_idx" ON "Receipt"("updatedById");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
