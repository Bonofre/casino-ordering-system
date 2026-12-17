// app/api/users/[id]/route.ts
export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import bcrypt from "bcryptjs"
import { cookies, headers } from "next/headers"

function normalizeRole(input: unknown): "admin" | "student" {
  const s = String(input ?? "").toLowerCase()
  return s === "admin" ? "admin" : "student"
}

async function requireAdminViaAuthMe(): Promise<{ ok: boolean; me: any }> {
  try {
    const h = headers()
    const host = h.get("host") || "localhost:3000"
    const proto = h.get("x-forwarded-proto") ?? "http"
    const cookieHeader = cookies().toString()
    const url = `${proto}://${host}/api/auth/me`
    const res = await fetch(url, { headers: { cookie: cookieHeader } })
    if (!res.ok) return { ok: false, me: null }
    const me = await res.json()
    const isAdmin = normalizeRole((me as any)?.role) === "admin"
    return { ok: isAdmin, me }
  } catch {
    return { ok: false, me: null }
  }
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminViaAuthMe()
  if (!auth.ok) return NextResponse.json({ message: "No autorizado" }, { status: 401 })

  try {
    const id = params.id
    const body = await req.json()

    // Reset de contraseña
    if (body?.action === "reset_password") {
      const temp = Math.random().toString(36).slice(-10)
      const hashed = await bcrypt.hash(temp, 10)
      const result = await db.query(
        `UPDATE "User" SET password = $1, "updatedAt" = NOW() WHERE id = $2 RETURNING id;`,
        [hashed, id]
      )
      if (result.rows.length === 0) {
        return NextResponse.json({ message: "Usuario no encontrado" }, { status: 404 })
      }
      return NextResponse.json({ tempPassword: temp })
    }

    // Cambiar rol
    if (body?.role) {
      const roleNorm = normalizeRole(body.role)
      const result = await db.query(
        `UPDATE "User" SET role = $1, "updatedAt" = NOW()
         WHERE id = $2
         RETURNING id, email, name, "studentId", role;`,
        [roleNorm, id]
      )
      if (result.rows.length === 0) {
        return NextResponse.json({ message: "Usuario no encontrado" }, { status: 404 })
      }
      const updated = result.rows[0]
      return NextResponse.json({ ...updated, role: normalizeRole(updated.role) })
    }

    // Actualizar nombre / studentId
    const fields: string[] = []
    const values: any[] = []
    if (typeof body?.name === "string") {
      values.push(body.name.trim() || null)
      fields.push(`name = $${values.length}`)
    }
    if (typeof body?.studentId === "string") {
      values.push(body.studentId.trim() || null)
      fields.push(`"studentId" = $${values.length}`)
    }

    if (fields.length > 0) {
      values.push(id)
      const result = await db.query(
        `UPDATE "User" SET ${fields.join(", ")}, "updatedAt" = NOW()
         WHERE id = $${values.length}
         RETURNING id, email, name, "studentId", role;`,
        values
      )
      if (result.rows.length === 0) {
        return NextResponse.json({ message: "Usuario no encontrado" }, { status: 404 })
      }
      const updated = result.rows[0]
      return NextResponse.json({ ...updated, role: normalizeRole(updated.role) })
    }

    return NextResponse.json({ message: "Nada para actualizar" }, { status: 400 })
  } catch (e: any) {
    return NextResponse.json({ message: e?.message ?? "Internal error" }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminViaAuthMe()
  if (!auth.ok) return NextResponse.json({ message: "No autorizado" }, { status: 401 })

  try {
    const result = await db.query(`DELETE FROM "User" WHERE id = $1 RETURNING id;`, [params.id])
    if (result.rows.length === 0) {
      return NextResponse.json({ message: "Usuario no encontrado" }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ message: e?.message ?? "Internal error" }, { status: 500 })
  }
}
