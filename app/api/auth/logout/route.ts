// app/api/auth/logout/route.ts
import { NextResponse } from "next/server"
import { endSession } from "@/lib/session"

export async function POST() {
  try {
    await endSession()

    return NextResponse.json({ message: "Sesión cerrada correctamente" })
  } catch (err) {
    console.error("❌ Error en /api/auth/logout:", err)
    return NextResponse.json({ message: "Error al cerrar sesión" }, { status: 500 })
  }
}
