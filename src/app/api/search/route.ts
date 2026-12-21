import { allowed } from "@/lib/throttle";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { searchGooglePlay, searchAppStore, SearchField, AppInfo } from "@/services/store";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    return NextResponse.json({ error: "Acceso no autorizado" }, { status: 401 });
  }

  if (!allowed("search:" + session.user.id, 30))
    return NextResponse.json({ error: "Vuelve a intentarlo más tarde" }, { status: 429 });
  const { searchParams } = new URL(req.url);
  const term = searchParams.get("term");
  const store = searchParams.get("store");
  const searchBy = (searchParams.get("searchBy") || "name") as SearchField;
  const page = Number(searchParams.get("page") || "1");
  const limit = Number(searchParams.get("limit") || "5");

  if (
    ![null, "google", "apple"].includes(store) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 10 ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 20 ||
    page * limit > 200
  )
    return NextResponse.json({ error: "Parámetros de búsqueda no válidos" }, { status: 400 });

  if (!term?.trim() || term.length > 150) {
    return NextResponse.json({ error: "Introduce entre 1 y 150 caracteres" }, { status: 400 });
  }

  if (!["name", "publisher", "package"].includes(searchBy)) {
    return NextResponse.json({ error: "Tipo de búsqueda no válido" }, { status: 400 });
  }

  try {
    let results: AppInfo[] = [];
    if (store === "google") {
      results = await searchGooglePlay(term, limit, page, searchBy);
    } else if (store === "apple") {
      results = await searchAppStore(term, limit, page, searchBy);
    } else {
      const [google, apple] = await Promise.all([
        searchGooglePlay(term, limit, page, searchBy),
        searchAppStore(term, limit, page, searchBy),
      ]);
      results = [...google, ...apple];
    }

    return NextResponse.json(results);
  } catch {
    console.error("Search API error");
    return NextResponse.json({ error: "Tienda temporalmente no disponible" }, { status: 500 });
  }
}
