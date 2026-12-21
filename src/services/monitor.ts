import type { PrismaClient, NotificationSubscription, ObservedApp } from "@prisma/client";

export type Release = { name: string; version: string | null; updatedAt?: Date; icon?: string };
export type Outcome = "accepted" | "expired" | "temporary_failure" | "permanent_failure" | "uncertain";
export type Sender = (
  subscription: NotificationSubscription,
  data: {
    title: string;
    body: string;
    icon?: string;
    url: string;
  },
) => Promise<Outcome>;

const minute = 60_000;
export function knownVersion(value: unknown) {
  return typeof value === "string" &&
    value.trim() &&
    !/^(n\/a|unknown|vary|varies with device)$/i.test(value.trim())
    ? value.trim()
    : null;
}

export function monitor(
  db: PrismaClient,
  lookup: (app: ObservedApp) => Promise<Release | null>,
  send: Sender,
  clock = () => new Date(),
) {
  async function check(app: ObservedApp) {
    const release = await lookup(app).catch(() => null);
    const now = clock();
    const version = knownVersion(release?.version);
    const previous = knownVersion(app.version);
    const changed = Boolean(previous && version && previous !== version);
    const until = changed ? new Date(+now + 60 * minute) : app.fastUntil;
    const fast = until && until > now;
    const interval = fast ? 5 : 360;
    const delay = version ? interval : Math.min(60, 5 * 2 ** app.failures);
    const schedule = {
      lastAttempt: now,
      checkInterval: interval,
      status: fast ? "fast" : "active",
      fastUntil: fast ? until : null,
      nextCheck: new Date(Math.min(+now + delay * minute, fast ? +until : Infinity)),
    };

    // Commit the observation and its pending deliveries together. Discard stale reads.
    await db.$transaction(async (tx) => {
      const result = await tx.observedApp.updateMany({
        where: { id: app.id, userId: app.userId, updatedAt: app.updatedAt, version: app.version },
        data:
          !version || !release
            ? { ...schedule, failures: { increment: 1 } }
            : {
                ...schedule,
                version,
                name: release.name,
                icon: release.icon,
                failures: 0,
                lastChecked: now,
                lastVersionDetectedAt: changed ? now : undefined,
                versionUpdatedAt: release.updatedAt ?? (previous === version ? undefined : null),
              },
      });
      if (!result.count || !changed || !version) return;
      const subscriptions = await tx.notificationSubscription.findMany({
        where: { userId: app.userId },
        select: { id: true },
      });
      for (const sub of subscriptions) {
        const key = { observedAppId: app.id, subscriptionId: sub.id, version };
        await tx.notificationDelivery.upsert({
          where: { observedAppId_subscriptionId_version: key },
          create: { ...key, nextRetryAt: now },
          update: {},
        });
      }
    });
  }

  async function dispatch(observedAppId?: string) {
    const now = clock();
    // A crash after provider acceptance is ambiguous. Never automatically replay it.
    await db.notificationDelivery.updateMany({
      where: { observedAppId, status: "sending", nextRetryAt: { lte: now } },
      data: { status: "uncertain" },
    });
    const ready = { observedAppId, status: "pending", nextRetryAt: { lte: now } };
    const pending = await db.notificationDelivery.findMany({ where: ready, select: { id: true } });
    for (const { id } of pending) {
      const claimed = await db.notificationDelivery.updateMany({
        where: { ...ready, id },
        data: {
          status: "sending",
          attempts: { increment: 1 },
          nextRetryAt: new Date(+clock() + 5 * minute),
        },
      });
      if (!claimed.count) continue;
      const job = await db.notificationDelivery.findUnique({
        where: { id },
        include: { app: true, subscription: true },
      });
      if (!job) continue;
      const { app, subscription, attempts } = job;
      const outcome =
        app.userId !== subscription.userId
          ? "permanent_failure"
          : await send(subscription, {
              title: "Actualización de " + app.name,
              body: "Ya está disponible la versión " + job.version + ".",
              icon: app.icon ?? undefined,
              url: "/",
            }).catch(() => "uncertain" as const);
      if (outcome === "expired") {
        await db.notificationSubscription.deleteMany({ where: { id: subscription.id } });
        continue;
      }
      const retry = outcome === "temporary_failure" && attempts < 3;
      await db.notificationDelivery.updateMany({
        where: { id },
        data: {
          status: retry ? "pending" : outcome,
          acceptedAt: outcome === "accepted" ? clock() : null,
          nextRetryAt: retry ? new Date(+clock() + attempts * 5 * minute) : undefined,
        },
      });
    }
  }

  async function refresh(id: string, userId: string) {
    const app = await db.observedApp.findUnique({ where: { id, userId } });
    if (!app) return null;
    await check(app);
    await dispatch(id);
    return db.observedApp.findUnique({ where: { id, userId } });
  }

  async function run() {
    const due = await db.observedApp.findMany({ where: { nextCheck: { lte: clock() } } });
    let errors = 0;
    for (const app of due) {
      try {
        await check(app);
      } catch {
        errors++;
      }
    }
    await dispatch();
    if (errors) throw new Error("Failed to persist " + errors + " checks");
  }
  return { run, refresh, dispatch };
}
