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
        status: "fast", fastUntil: new Date(Date.now() + 3600000),
        checkInterval: 5,
        nextCheck: new Date(), // Check now
      },
    });

    return NextResponse.json(app);
  } catch {
    console.error("Trigger update API error");
    return NextResponse.json({ error: "No se ha podido activar el modo rápido" }, { status: 500 });
  }
}
