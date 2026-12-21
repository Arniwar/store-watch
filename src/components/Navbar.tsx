"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import NotificationManager, { detachPush } from "./NotificationManager";

export default function Navbar() {
  const { data: session } = useSession();

  return (
    <nav className="bg-white border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap gap-2 justify-between min-h-16 py-2">
          <div className="flex items-center">
            <Link href="/" className="flex-shrink-0 flex items-center">
              <span className="text-2xl font-bold text-brand">StoreWatch</span>
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {session ? (
              <>
                <Link
                  href="/search"
                  className="text-sm font-medium text-gray-600 hover:text-brand transition-colors"
                >
                  Buscar apps
                </Link>
                <NotificationManager />
                <span className="text-sm text-gray-600 hidden sm:block border-l pl-4 border-gray-100 h-6 flex items-center">
                  {session.user?.name || session.user?.email}
                </span>
                <button
                  onClick={async () => { try { await detachPush(); } finally { await signOut(); } }}
                  className="text-sm font-medium text-gray-600 hover:text-brand transition-colors"
                >
                  Cerrar sesión
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-sm font-medium text-gray-600 hover:text-brand transition-colors"
                >
                  Iniciar sesión
                </Link>
                <Link
                  href="/register"
                  className="bg-brand text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-opacity-90 transition-colors"
                >
                  Registrarme
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
