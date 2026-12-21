import test from "node:test";
import assert from "node:assert/strict";
import webpush from "web-push";
import gplay from "google-play-scraper";
import { validEndpoint, sendNotification } from "../src/services/notifications";
import { lookup, searchAppStore, validApp } from "../src/services/store";
import { allowed } from "../src/lib/throttle";

test("provider identifiers and endpoints are constrained", () => {
  assert.ok(validApp("google", "org.example.app"));
  assert.ok(!validApp("other", "1234"));
  assert.ok(!validApp("apple", "not-a-number"));
  assert.ok(!validEndpoint("https://example.invalid"));
});

test("rate limit resets at one minute", () => {
  assert.ok(allowed("fixture", 1, 0));
  assert.ok(!allowed("fixture", 1, 59999));
  assert.ok(allowed("fixture", 1, 60000));
});

test("Apple lookup uses the matching ID and store date", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      results: [
        { trackId: 123, trackName: "Example", version: "2.0", currentVersionReleaseDate: "2026-01-01" },
      ],
    }),
  );
  assert.equal((await lookup({ store: "apple", appId: "123" }))?.updatedAt?.getUTCFullYear(), 2026);
  assert.equal(await lookup({ store: "apple", appId: "456" }), null);
});
test("store failures propagate separately from empty search", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  await assert.rejects(searchAppStore("orbit", 8, 1, "name"));
});
test("Play normalizes unavailable versions", async (t) => {
  t.mock.method(gplay, "app", async () => ({ appId: "org.example", title: "Orbit", version: "N/A" }));
  assert.equal((await lookup({ store: "google", appId: "org.example" }))?.version, null);
});

for (const [code, expected] of [
  [201, "accepted"],
  [410, "expired"],
  [503, "temporary_failure"],
  [429, "temporary_failure"],
  [400, "permanent_failure"],
  [0, "uncertain"],
] as const) {
  test("push adapter maps " + code, async (t) => {
    t.mock.method(webpush, "sendNotification", async () => {
      if (code !== 201) throw { statusCode: code };
    });
    const saved = process.env;
    try {
      process.env = {
        NODE_ENV: "test",
        NEXT_PUBLIC_VAPID_PUBLIC_KEY: "mock",
        VAPID_PRIVATE_KEY: "mock",
        VAPID_CONTACT_EMAIL: "test@example.invalid",
      };
      assert.equal(
        await sendNotification(
          {
            endpoint: "https://fcm.googleapis.com/fake",
            auth: "-",
            p256dh: "-",
            id: "fake",
            userId: "demo",
            createdAt: new Date(),
          },
          { title: "-", body: "-", url: "/" },
        ),
        expected,
      );
    } finally {
      process.env = saved;
    }
  });
}
