"use client";

import { ObservedApp } from "@prisma/client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const estados: Record<string, string> = {
  pending: "pendiente", sending: "en curso", accepted: "aceptado", uncertain: "sin confirmar",
  temporary_failure: "reintentos agotados", permanent_failure: "fallo definitivo",
};

export default function AppCard({ app, deliveries }: { app: ObservedApp; deliveries: string[] }) {
  const [loading, setLoading] = useState<string | null>(null);
  const router = useRouter();

  const format = (date: Date) => new Date(date).toLocaleString("es-ES", { timeZone: "UTC", dateStyle: "short", timeStyle: "short" }) + " UTC";
  const lastChecked = format(app.lastChecked);
  const [error, setError] = useState(false);

  const storeUrl =
    app.store === "google"
      ? `https://play.google.com/store/apps/details?id=${app.appId}`
      : `https://apps.apple.com/app/id${app.appId}`;

  const handleAction = async (action: "trigger" | "untrigger" | "refresh" | "delete") => {
    setError(false);
    setLoading(action);
    try {
      let url = `/api/apps/${app.id}`;
      let method = "POST";

      if (action === "delete") {
        method = "DELETE";
      } else {
        url = `/api/apps/${app.id}/${action}`;
      }

      const res = await fetch(url, { method });
      if (!res.ok) setError(true);
      if (res.ok) {
        router.refresh();
      }
    } catch (err) {
      setError(true);
      console.error(err);
    } finally {
      setLoading(null);
    }
  };

  // Fix icon path - ensure it starts with / for local icons
  const iconSrc =
    app.icon?.startsWith("/") || app.icon?.startsWith("http")
      ? app.icon
      : app.icon
        ? `/${app.icon}`
        : null;

  return (
    <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
      <div>
        <div className="flex items-start space-x-4">
          <div className="relative w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 border border-gray-100 bg-gray-50">
            {iconSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={iconSrc}
                alt={app.name}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                  (e.target as HTMLImageElement).nextElementSibling?.classList.remove("hidden");
                }}
              />
            ) : null}
            <div
              className={`w-full h-full flex items-center justify-center text-gray-400 font-bold text-xl ${iconSrc ? "hidden" : ""}`}
            >
              {app.name.charAt(0).toUpperCase()}
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-bold text-gray-900 truncate" title={app.name}>
              {app.name}
            </h3>
            <p className="text-xs text-gray-400 truncate font-mono">{app.appId}</p>
            <div className="flex items-center mt-2 gap-2 flex-wrap">
              <a
                href={storeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider transition-colors ${
                  app.store === "google"
                    ? "bg-blue-50 text-blue-600 hover:bg-blue-100"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {app.store === "google" ? "Play Store" : "App Store"}
              </a>
              {app.status === "fast" && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#086655] text-white font-bold uppercase tracking-wider">
                  Modo rápido
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-gray-100 space-y-2">
          <div className="flex flex-wrap gap-1 justify-between text-xs text-gray-500">
            <span>Versión actual</span>
            <span className="font-bold text-gray-900">{app.version === "VARY" ? "Según dispositivo" : app.version || "Sin datos"}</span>
          </div>
          <div className="flex flex-wrap gap-1 justify-between text-xs text-gray-500">
            <span>Publicación en tienda</span>
            <span className="font-medium text-gray-900">
              {app.versionUpdatedAt
                ? new Date(app.versionUpdatedAt).toLocaleDateString("es-ES", {
                    timeZone: "UTC",
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : "Sin datos"}
            </span>
          </div>
          <div className="flex flex-wrap gap-1 justify-between text-xs text-gray-500">
            <span>Frecuencia</span>
            <span className="font-medium text-gray-900">{app.checkInterval} min</span>
          </div>
          <div className="flex flex-wrap gap-1 justify-between text-xs text-gray-500">
            <span>Última consulta correcta</span>
            <span className="font-medium text-gray-900">{lastChecked}</span>
          </div>
          <div className="flex flex-wrap gap-1 justify-between text-xs text-gray-500">
            Próxima consulta <span>{format(app.nextCheck)}</span>
          </div>
          {app.failures > 0 && (
            <p role="alert" className="text-xs text-amber-800">
              La tienda no está disponible. Se ha programado un reintento.
            </p>
          )}
          {app.lastVersionDetectedAt && (
            <p className="text-xs text-gray-600">
              Avisos:{" "}
              {deliveries.length
                ? deliveries.map(status => estados[status] ?? "desconocido").join(", ")
                : "Sin registros de envío"}
            </p>
          )}
          {error && <p role="alert">No se ha podido completar la acción. Vuelve a intentarlo.</p>}
        </div>
      </div>

      <div className="mt-6 space-y-2">
        {/* Action buttons row */}
        <div className="flex gap-2">
          <button
            onClick={() => handleAction("refresh")}
            disabled={loading !== null}
            className="flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all bg-blue-50 text-blue-600 hover:bg-blue-100 disabled:opacity-50"
          >
            {loading === "refresh" ? "Consultando…" : "Comprobar ahora"}
          </button>
          <button
            onClick={() => handleAction("delete")}
            disabled={loading !== null}
            className="py-2 px-3 rounded-lg text-xs font-bold transition-all bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-50"
          >
            {loading === "delete" ? "..." : "Eliminar"}
          </button>
        </div>

        {/* Trigger/Untrigger button */}
        {app.status === "fast" ? (
          <button
            onClick={() => handleAction("untrigger")}
            disabled={loading !== null}
            className="w-full py-2 px-4 rounded-lg text-xs font-bold transition-all bg-orange-50 text-orange-600 hover:bg-orange-100 disabled:opacity-50"
          >
            {loading === "untrigger" ? "Desactivando…" : "Desactivar el modo rápido"}
          </button>
        ) : (
          <button
            onClick={() => handleAction("trigger")}
            disabled={loading !== null}
            className="w-full py-2 px-4 rounded-lg text-xs font-bold transition-all bg-[#086655] text-white hover:opacity-90 shadow-sm disabled:opacity-50"
          >
            {loading === "trigger" ? "Activando…" : "Comprobar cada 5 min durante 1 hora"}
          </button>
        )}
      </div>
    </div>
  );
}
