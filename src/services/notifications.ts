import webpush from "web-push";
import type { Sender } from "./monitor";

export function validEndpoint(value: unknown) {
  if (typeof value !== "string" || !URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    !url.port &&
    !url.username &&
    !url.password &&
    [
      "fcm.googleapis.com",
      "updates.push.services.mozilla.com",
      "web.push.apple.com",
      "notify.windows.com",
    ].some((host) => url.hostname === host || url.hostname.endsWith("." + host))
  );
}

export const sendNotification: Sender = async (subscription, payload) => {
  const {
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_CONTACT_EMAIL: email,
  } = process.env;
  const { endpoint, p256dh, auth } = subscription;
  if (!validEndpoint(endpoint) || !publicKey || !privateKey || !email) return "permanent_failure";
  try {
    await webpush.sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(payload), {
      timeout: 10000,
      vapidDetails: { subject: "mailto:" + email, publicKey, privateKey },
    });
    return "accepted";
  } catch (error) {
    const code = (error as { statusCode?: number }).statusCode;
    if (!code) return "uncertain";
    if (code === 404 || code === 410) return "expired";
    return code === 429 || code >= 500 ? "temporary_failure" : "permanent_failure";
  }
};
