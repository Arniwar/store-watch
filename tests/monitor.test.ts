import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { sandbox } from "../scripts/sandbox";
import { monitor, type Outcome } from "../src/services/monitor";

const { db, close } = sandbox();
after(close);
const at = (min: number) => new Date(Date.UTC(2026, 0, 1, 10, min));
let time: number, version: string | null, attempts: string[], outcomes: Outcome[], offline: boolean;
const read = () => db.observedApp.findUniqueOrThrow({ where: { id: "app" } });
const jobs = () => db.notificationDelivery.findMany();
const engine = monitor(
  db,
  async () => {
    if (offline) throw Error("offline");
    return { name: "Orbit", version, updatedAt: at(-1440) };
  },
  async (sub) => {
    attempts.push(sub.id);
    return outcomes.shift() ?? "accepted";
  },
  () => at(time),
);
async function subscribe(id: string, userId = "owner") {
  await db.notificationSubscription.create({
    data: { id, userId, endpoint: id, auth: "-", p256dh: "-" },
  });
}
async function tick(t = 0) {
  time = t;
  await engine.run();
  return read();
}
beforeEach(async () => {
  time = 0;
  version = "2";
  attempts = [];
  outcomes = [];
  offline = false;
  await db.notificationSubscription.deleteMany();
  await db.observedApp.deleteMany();
  await db.user.deleteMany();
  for (const id of ["owner", "other"])
    await db.user.create({ data: { id, email: id + "@example.invalid", password: "-" } });
  await subscribe("a");
  await db.observedApp.create({
    data: {
      id: "app",
      userId: "owner",
      version: "1",
      name: "Orbit",
      appId: "demo.orbit",
      store: "google",
      nextCheck: at(0),
      lastChecked: at(-360),
    },
  });
});

test("stable six-hour interval", async () => {
  version = "1";
  assert.deepEqual((await tick()).nextCheck, at(360));
});
test("skip checks before deadline", async () => {
  assert.deepEqual((await tick(-1)).lastChecked, at(-360));
});
test("new release starts five-minute checks", async () => {
  assert.deepEqual((await tick()).nextCheck, at(5));
});
test("publication and detection are independent", async () => {
  const app = await tick();
  assert.deepEqual(app.versionUpdatedAt, at(-1440));
  assert.deepEqual(app.lastVersionDetectedAt, at(0));
});
test("intermediate checks never extend the window", async () => {
  for (let i = 0; i <= 55; i += 5) assert.deepEqual((await tick(i)).fastUntil, at(60));
});
test("exact expiry at 11:00", async () => {
  await tick();
  await tick(55);
  assert.deepEqual((await tick(60)).nextCheck, at(420));
});
test("a second version restarts the hour", async () => {
  await tick();
  version = "3";
  await tick(30);
  assert.deepEqual((await tick(60)).fastUntil, at(90));
  assert.equal((await tick(90)).checkInterval, 360);
  assert.equal(attempts.length, 2);
});
for (const baseline of [null, "N/A", "VARY", "Varies with device"])
  test("first sample after " + baseline, async () => {
    await db.observedApp.update({ where: { id: "app" }, data: { version: baseline } });
    assert.equal((await tick()).version, "2");
    assert.equal(attempts.length, 0);
  });
test("missing version preserves baseline", async () => {
  version = null;
  assert.equal((await tick()).version, "1");
});
test("outage preserves last successful check", async () => {
  offline = true;
  const row = await tick();
  assert.deepEqual(row.lastChecked, at(-360));
  assert.deepEqual(row.lastAttempt, at(0));
});
test("store backoff and recovery", async () => {
  offline = true;
  assert.deepEqual((await tick()).nextCheck, at(5));
  assert.deepEqual((await tick(5)).nextCheck, at(15));
  offline = false;
  assert.equal((await tick(15)).failures, 0);
});
test("zero subscriptions", async () => {
  await db.notificationSubscription.deleteMany();
  await tick();
  assert.deepEqual(await jobs(), []);
});
test("acceptance is recorded only once", async () => {
  await tick();
  await tick(5);
  assert.deepEqual(attempts, ["a"]);
  assert.deepEqual((await jobs())[0].acceptedAt, at(0));
});
test("temporary failure retries independently", async () => {
  outcomes = ["temporary_failure"];
  await tick();
  time = 5;
  await engine.dispatch();
  assert.equal((await jobs())[0].status, "accepted");
  assert.equal(attempts.length, 2);
});
test("three-attempt limit", async () => {
  outcomes = Array(4).fill("temporary_failure");
  for (const t of [0, 5, 15, 30]) await tick(t);
  assert.equal(attempts.length, 3);
  assert.equal((await jobs())[0].status, "temporary_failure");
});
for (const state of ["uncertain", "permanent_failure"] as const)
  test("no replay on " + state, async () => {
    outcomes = [state];
    await tick();
    await tick(10);
    assert.equal(attempts.length, 1);
    assert.equal((await jobs())[0].status, state);
  });
test("expired endpoint removed", async () => {
  outcomes = ["expired"];
  await tick();
  assert.equal(await db.notificationSubscription.count(), 0);
});
test("partial acceptance retries only failed target", async () => {
  await subscribe("b");
  outcomes = ["accepted", "temporary_failure"];
  await tick();
  await tick(5);
  assert.equal(attempts.length, 3);
  assert.equal(attempts[1], attempts[2]);
});
test("concurrent passes", async () => {
  await Promise.all([engine.run(), engine.run()]);
  assert.deepEqual(attempts, ["a"]);
});
test("concurrent refresh and scheduler", async () => {
  await Promise.all([engine.run(), engine.refresh("app", "owner")]);
  assert.deepEqual(attempts, ["a"]);
});
test("manual refresh detects and reschedules", async () => {
  await engine.refresh("app", "owner");
  await tick();
  assert.deepEqual(attempts, ["a"]);
  assert.deepEqual((await read()).nextCheck, at(5));
});
test("cannot refresh another user's app", async () => {
  assert.equal(await engine.refresh("app", "other"), null);
  assert.equal((await read()).version, "1");
});
test("no cross-user delivery", async () => {
  await subscribe("b", "other");
  await tick();
  assert.deepEqual(attempts, ["a"]);
});

test("an interrupted sending claim is quarantined without replay", async () => {
  await db.notificationDelivery.create({
    data: {
      observedAppId: "app",
      subscriptionId: "a",
      version: "2",
      status: "sending",
      attempts: 1,
      nextRetryAt: at(5),
    },
  });
  await tick();
  await tick(5);
  assert.equal((await jobs())[0].status, "uncertain");
  assert.deepEqual(attempts, []);
});
test("a repeated version after rollback does not replay acceptance", async () => {
  await tick();
  version = "1";
  await tick(5);
  version = "2";
  await tick(10);
  assert.equal(attempts.length, 2);
});
