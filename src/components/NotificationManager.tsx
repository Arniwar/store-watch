"use client";

import { useEffect, useState } from "react";

const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
async function save(sub: PushSubscription) {
  const response = await fetch("/api/subscribe", {
    method: "POST",
    body: JSON.stringify(sub),
    headers: { "Content-Type": "application/json" },
  });
  if (!response.ok) throw Error("Suscripción rechazada");
}

export async function detachPush() {
  if (!("serviceWorker" in navigator && "PushManager" in window)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const sub = await registration?.pushManager.getSubscription();
  if (!sub) return;
  try {
    await fetch("/api/subscribe", {
      method: "DELETE",
      body: JSON.stringify({ endpoint: sub.endpoint }),
    });
  } finally {
    await sub.unsubscribe();
  }
}

export default function NotificationManager() {
  const [state, setState] = useState("hidden");
  useEffect(() => {
    if (!key || !("serviceWorker" in navigator && "PushManager" in window)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(async (registration) => {
        const sub = await registration.pushManager.getSubscription();
        if (sub) await save(sub);
        setState(sub ? "Avisos activos" : "Activar avisos");
      })
      .catch(() => setState("Reintentar activación"));
  }, []);
  if (!key || state === "hidden") return null;
  async function enable() {
    try {
      const registration = await navigator.serviceWorker.ready;
      await save(
        await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }),
      );
      setState("Avisos activos");
    } catch {
      setState("Reintentar activación");
    }
  }
  return (
    <button className="text-sm text-brand" disabled={state === "Avisos activos"} onClick={enable}>
      {state}
    </button>
  );
}
