import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    return NextResponse.json({ error: "Acceso no autorizado" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const app = await prisma.observedApp.update({
      where: { 
        id,
        userId: session.user.id
      },
      data: {
        status: "active", fastUntil: null, nextCheck: new Date(Date.now() + 360 * 60000),
        checkInterval: 360,
      },
    });

    return NextResponse.json(app);
  } catch {
    console.error("Untrigger update API error");
    return NextResponse.json({ error: "No se ha podido desactivar el modo rápido" }, { status: 500 });
  }
}
