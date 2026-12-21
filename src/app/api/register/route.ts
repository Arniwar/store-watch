import { allowed } from "@/lib/throttle";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";

export async function POST(req: Request) {
  try {
    const { email, password, name } = await req.json();

    if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof password !== "string" || password.length < 10 || Buffer.byteLength(password) > 72 ||
        (name != null && (typeof name !== "string" || name.length > 100))) {
      return NextResponse.json(
        { error: "Introduce un correo válido y una contraseña de al menos 10 caracteres (máximo 72 bytes)" },
        { status: 400 }
      );
    }

    if (!allowed("register", 20)) return NextResponse.json({ error: "Vuelve a intentarlo más tarde" }, { status: 429 });
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Esta cuenta ya existe" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
      },
    });

    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
    });
  } catch {
    console.error("Registration error");
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
