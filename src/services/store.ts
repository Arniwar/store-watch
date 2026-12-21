import gplay from "google-play-scraper";
import { knownVersion } from "./monitor";

export type SearchField = "name" | "publisher" | "package";
export interface AppInfo {
  store: "google" | "apple";
  appId: string;
  name: string;
  icon?: string;
  version: string | null;
  updatedAt?: Date;
  publisher?: string;
}

export function validApp(store: unknown, id: unknown) {
  return (
    typeof id === "string" &&
    (store === "google"
      ? /^[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+$/.test(id) && id.length <= 255
      : store === "apple" && /^\d{1,15}$/.test(id))
  );
}

function icon(value?: string) {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (
    url.protocol === "https:" &&
    /\.(googleusercontent\.com|ggpht\.com|mzstatic\.com)$/.test(url.hostname)
  )
    return url.href;
}

function date(value?: string | number) {
  if (value && Number.isFinite(+new Date(value))) return new Date(value);
}

type AppleResult = {
  trackId: number;
  trackName: string;
  version?: string;
  artistName?: string;
  artworkUrl100?: string;
  currentVersionReleaseDate?: string;
};

async function apple(query: string, search = false): Promise<AppInfo[]> {
  const response = await fetch(
    "https://itunes.apple.com/" +
      (search ? "search" : "lookup") +
      "?country=es&entity=software&" +
      query,
    { signal: AbortSignal.timeout(10000), cache: "no-store" },
  );
  if (!response.ok) throw new Error("App Store unavailable");
  const { results }: { results: AppleResult[] } = await response.json();
  return results
    .filter((r) => r.trackName && Number.isInteger(r.trackId))
    .map((r) => ({
      store: "apple",
      name: r.trackName,
      appId: String(r.trackId),
      publisher: r.artistName,
      version: knownVersion(r.version),
      updatedAt: date(r.currentVersionReleaseDate),
      icon: icon(r.artworkUrl100),
    }));
}

const options = {
  country: "es",
  lang: "es",
  requestOptions: { timeout: { request: 10000 }, retry: { limit: 0 } },
};

export async function lookup({
  store,
  appId,
}: {
  store: string;
  appId: string;
}): Promise<AppInfo | null> {
  if (!validApp(store, appId)) return null;
  if (store === "apple") return (await apple("id=" + appId)).find((r) => r.appId === appId) ?? null;
  const r = await gplay.app({ ...options, appId });
  if (!r.title || r.appId !== appId) return null;
  return {
    store: "google",
    appId,
    name: r.title,
    publisher: r.developer,
    version: knownVersion(r.version),
    updatedAt: date(r.updated),
    icon: icon(r.icon),
  };
}

function publisherMatches(term: string, by: SearchField) {
  return (app: AppInfo) =>
    by !== "publisher" || app.publisher?.toLowerCase().includes(term.toLowerCase());
}

export async function searchAppStore(term: string, limit: number, page: number, by: SearchField) {
  if (by === "package") {
    const app =
      page === 1 && (await lookup({ store: "apple", appId: term.match(/\/id(\d+)/)?.[1] ?? term }));
    return app ? [app] : [];
  }
  const results = await apple("term=" + encodeURIComponent(term) + "&limit=" + limit * page, true);
  return results.slice((page - 1) * limit).filter(publisherMatches(term, by));
}

export async function searchGooglePlay(term: string, limit: number, page: number, by: SearchField) {
  const id = term.match(/[?&]id=([\w.]+)/)?.[1];
  if (by === "package" || id) {
    const app = page === 1 && (await lookup({ store: "google", appId: id ?? term }));
    return app ? [app] : [];
  }
  const results = await gplay.search({ ...options, term, num: page * limit });
  let ids = results.map((r) => r.appId);
  if (!ids.length) {
    const response = await fetch(
      "https://play.google.com/store/search?c=apps&hl=es&gl=es&q=" + encodeURIComponent(term),
      { signal: AbortSignal.timeout(10000) },
    );
    if (!response.ok) throw new Error("Google Play unavailable");
    ids = [
      ...new Set(
        Array.from(
          (await response.text()).matchAll(/\/store\/apps\/details\?id=([\w.]+)/g),
          (m) => m[1],
        ),
      ),
    ];
  }
  const details = await Promise.all(
    ids
      .slice((page - 1) * limit, page * limit)
      .map((appId) => lookup({ store: "google", appId }).catch(() => null)),
  );
  const apps = details.filter((app): app is AppInfo => !!app);
  if (details.length && !apps.length) throw new Error("Google Play details unavailable");
  return apps.filter(publisherMatches(term, by));
}
