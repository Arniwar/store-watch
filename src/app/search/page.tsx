import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import SearchAppsView from "@/components/SearchAppsView";
import { authOptions } from "@/lib/auth";

export default async function SearchPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Buscar apps</h1>
          <p className="text-gray-600 mt-1">
            Elige una tienda y busca por nombre, desarrollador o identificador.
          </p>
        </div>
        <SearchAppsView />
      </main>
    </div>
  );
}
