import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import prisma from "@/lib/prisma";
import AppCard from "@/components/AppCard";
import Link from "next/link";



export default async function Home() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  const observedApps = await prisma.observedApp.findMany({
    where: { userId: session.user.id },
    include: { deliveries: { select: { version: true, status: true } } },
    orderBy: { versionUpdatedAt: "desc" },
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Mis aplicaciones</h1>
            <p className="text-gray-600 mt-1">Consulta las versiones y administra el seguimiento</p>
          </div>
          <Link
            href="/search"
            className="inline-flex items-center justify-center bg-brand text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:opacity-95"
          >
            Buscar apps
          </Link>
        </div>

        {observedApps.length === 0 ? (
          <div className="bg-white p-12 rounded-xl border border-gray-100 text-center shadow-sm">
            <h3 className="text-lg font-medium text-gray-900">Todavía no sigues ninguna aplicación</h3>
            <p className="text-gray-600 mt-2">Busca una aplicación para empezar a seguir sus versiones.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {observedApps.map((app) => (
              <AppCard key={app.id} app={app} deliveries={app.deliveries.filter(d => d.version === app.version).map(d => d.status)} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
