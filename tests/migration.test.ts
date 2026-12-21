import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

test("upgrading a legacy watch preserves ownership, version and due time", () => {
  const sqlite = new DatabaseSync(":memory:");
  const apply = (migration: string) =>
    sqlite.exec(readFileSync("prisma/migrations/" + migration + "/migration.sql", "utf8"));
  try {
    apply("20260127100644_init");
    apply("20260127105912_add_version_updated_at");
    sqlite.exec(`
      INSERT INTO User(id,email,password,updatedAt) VALUES ('u','demo@example.invalid','-',1000);
      INSERT INTO ObservedApp(id,store,appId,name,version,userId,updatedAt,status,nextCheck,checkInterval)
      VALUES ('app','google','demo.orbit','Orbit','2.1','u',1000,'update_sent',9000,5);
      INSERT INTO NotificationSubscription(id,endpoint,p256dh,auth,userId) VALUES ('s','fake','-','-','u');
    `);
    apply("20261221000000_monitor");
    const app = sqlite.prepare("SELECT * FROM ObservedApp").get();
    assert.equal(app?.userId, "u");
    assert.equal(app?.version, "2.1");
    assert.equal(app?.nextCheck, 9000);
    assert.equal(app?.status, "active");
    assert.equal(app?.fastUntil, null);
    assert.equal(app?.checkInterval, 360);
    assert.equal(sqlite.prepare("SELECT userId FROM NotificationSubscription").get()?.userId, "u");
    assert.deepEqual(sqlite.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    sqlite.close();
  }
});
