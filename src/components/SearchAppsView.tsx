"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { AppInfo } from "@/services/store";

type PlatformFilter = "google" | "apple";
type SearchField = "name" | "publisher" | "package";

const PAGE_SIZE = 8;

export default function SearchAppsView() {
  const [platform, setPlatform] = useState<PlatformFilter>("google");
  const [searchBy, setSearchBy] = useState<SearchField>("name");
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<AppInfo[]>([]);
  const [page, setPage] = useState(1);
  const [hasSearched, setHasSearched] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();

  const inputPlaceholder = useMemo(() => {
    if (searchBy === "package") {
      return platform === "google"
        ? "Ejemplo: com.spotify.music o enlace de Google Play"
        : "Ejemplo: 324684580 o enlace de App Store";
    }

    if (searchBy === "publisher") {
      return "Ejemplo: Spotify AB";
    }

    return "Ejemplo: Spotify";
  }, [platform, searchBy]);

  const runSearch = async (targetPage: number) => {
    const trimmedTerm = term.trim();
    if (!trimmedTerm) {
      setError("Escribe un término de búsqueda.");
      return;
    }

    setError(null);
    if (targetPage === 1) {
      setLoading(true);
      setHasSearched(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const url = new URL("/api/search", window.location.origin);
      url.searchParams.set("term", trimmedTerm);
      url.searchParams.set("store", platform);
      url.searchParams.set("searchBy", searchBy);
      url.searchParams.set("limit", PAGE_SIZE.toString());
      url.searchParams.set("page", targetPage.toString());

      const response = await fetch(url.toString());
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "No se ha podido completar la búsqueda");
      }

      const nextResults = data as AppInfo[];

      if (targetPage === 1) {
        setResults(nextResults);
      } else {
        setResults((previous) => [...previous, ...nextResults]);
      }

      setPage(targetPage);
      setHasMore(targetPage < 20 && nextResults.length === PAGE_SIZE);
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Error inesperado";
      setError(message);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const handleSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runSearch(1);
  };

  const handleAddApp = async (app: AppInfo) => {
    try {
      const response = await fetch("/api/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(app),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "No se ha podido añadir la aplicación");
      }

      router.push("/");
      router.refresh();
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Error inesperado";
      alert(message);
    }
  };

  return (
    <section className="bg-white border border-gray-100 rounded-xl shadow-sm p-4 sm:p-6">
      <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <select
          value={platform}
          onChange={(event) => setPlatform(event.target.value as PlatformFilter)}
          className="bg-white border border-gray-200 rounded-lg px-3 py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="google">Google Play</option>
          <option value="apple">App Store</option>
        </select>

        <select
          value={searchBy}
          onChange={(event) => setSearchBy(event.target.value as SearchField)}
          className="bg-white border border-gray-200 rounded-lg px-3 py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="name">Nombre de la app</option>
          <option value="publisher">Desarrollador</option>
          <option value="package">Paquete o ID de la app</option>
        </select>

        <input
          type="text"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={inputPlaceholder}
          className="md:col-span-2 bg-white border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand"
        />

        <button
          type="submit"
          disabled={loading}
          className="md:col-span-4 bg-brand text-white rounded-lg px-4 py-2.5 text-sm font-medium hover:opacity-95 disabled:opacity-60"
        >
          {loading ? "Buscando…" : "Buscar apps"}
        </button>
      </form>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {hasSearched && !loading && results.length === 0 && !error && (
        <div className="mt-6 rounded-lg border border-gray-100 bg-gray-50 p-6 text-sm text-gray-600">
          No hay aplicaciones que coincidan con tu búsqueda.
        </div>
      )}

      {results.length > 0 && (
        <div className="mt-6 space-y-3">
          {results.map((app, index) => (
            <article
              key={`${app.store}-${app.appId}-${index}`}
              className="flex flex-col sm:flex-row sm:items-center gap-4 border border-gray-100 rounded-xl p-3"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {app.icon && <img src={app.icon} alt="" className="h-14 w-14 rounded-xl shrink-0" />}

              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-gray-900 truncate">{app.name}</p>
                <p className="text-sm text-gray-500 truncate">{app.appId}</p>
                {app.publisher && <p className="text-sm text-gray-500 truncate">Desarrollador: {app.publisher}</p>}
              </div>

              <button
                onClick={() => handleAddApp(app)}
                className="bg-brand text-white text-sm font-medium rounded-lg px-4 py-2 hover:opacity-95"
              >
                Seguir
              </button>
            </article>
          ))}

          {hasMore && (
            <div className="pt-2">
              <button
                onClick={() => runSearch(page + 1)}
                disabled={loadingMore}
                className="w-full border border-gray-200 rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
              >
                {loadingMore ? "Cargando…" : "Cargar más"}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
