import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

import { lookup, validApp } from "@/services/store";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    return NextResponse.json({ error: "Acceso no autorizado" }, { status: 401 });
  }

  try {
    const { store, appId } = await req.json();
    if (!validApp(store, appId)) return NextResponse.json({ error: "Aplicación no válida" }, { status: 400 });
    const details = await lookup({ store, appId }).catch(() => null);
    if (!details) return NextResponse.json({ error: "Tienda no disponible o aplicación no encontrada" }, { status: 502 });
    const app = await prisma.observedApp.create({
      data: {
        store,
        appId,
        name: details.name, icon: details.icon, version: details.version,
        versionUpdatedAt: details.updatedAt, lastAttempt: new Date(),
        userId: session.user.id,
        checkInterval: 360, // Default 6 hours
        nextCheck: new Date(Date.now() + 360 * 60000),
      },
    });

    return NextResponse.json(app);
  } catch (error: unknown) {
    console.error("Add app API error");
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json({ error: "Ya sigues esta aplicación" }, { status: 400 });
    }
    return NextResponse.json({ error: "No se ha podido añadir la aplicación" }, { status: 500 });
  }
}
