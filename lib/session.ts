// lib/session.ts
import { createHmac, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { db } from "@/lib/db"

const COOKIE = "te_session"
const MAX_AGE = 60 * 60 * 24 * 7 // 7 días, en segundos

// Cookies sin firma de versiones anteriores: ya no se leen, solo se borran
const LEGACY_COOKIES = ["te_user_id", "te_user_email", "x-demo-user"]

export interface SessionUser {
  id: string
  email: string
  name: string
  studentId: string | null
  role: string
}

type AuthResult =
  | { user: SessionUser; error?: undefined }
  | { user?: undefined; error: NextResponse }

/** Roles que atienden pedidos y cobros. */
export const STAFF = ["admin", "cashier"]

function sign(payload: string): Buffer {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET no está definido o tiene menos de 32 caracteres")
  }
  return createHmac("sha256", secret).update(payload).digest()
}

function createToken(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE
  const payload = Buffer.from(JSON.stringify({ userId, exp })).toString("base64url")
  return `${payload}.${sign(payload).toString("base64url")}`
}

function readToken(token: string): string | null {
  const [payload, signature, extra] = token.split(".")
  if (!payload || !signature || extra !== undefined) return null

  const expected = sign(payload)
  const received = Buffer.from(signature, "base64url")
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null

  const { userId, exp } = JSON.parse(Buffer.from(payload, "base64url").toString())
  return exp > Date.now() / 1000 ? String(userId) : null
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  }
}

export async function startSession(userId: string) {
  const token = createToken(userId)
  const jar = await cookies()
  jar.set(COOKIE, token, cookieOptions(MAX_AGE))
  for (const name of LEGACY_COOKIES) jar.set(name, "", cookieOptions(0))
}

export async function endSession() {
  const jar = await cookies()
  for (const name of [COOKIE, ...LEGACY_COOKIES]) jar.set(name, "", cookieOptions(0))
}

/** Usuario de la sesión actual, con el rol vigente en la BD, o null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value
  const userId = token ? readToken(token) : null
  if (!userId) return null

  const { rows } = await db.query(
    `SELECT id, email, name, "studentId", role FROM "User" WHERE id = $1 LIMIT 1;`,
    [userId]
  )
  return rows[0] ?? null
}

export function hasRole(user: SessionUser, roles: string[]): boolean {
  return roles.includes(String(user.role).toLowerCase())
}

/** Exige sesión y, si se indican roles, que el usuario tenga uno de ellos. */
export async function requireUser(roles?: string[]): Promise<AuthResult> {
  await cookies() // fuera del try: así Next detecta que la ruta es dinámica
  let user: SessionUser | null
  try {
    user = await getSessionUser()
  } catch (err) {
    console.error("Error al validar la sesión:", err)
    return { error: NextResponse.json({ message: "Internal Server Error" }, { status: 500 }) }
  }
  if (!user) {
    return { error: NextResponse.json({ message: "Debes iniciar sesión" }, { status: 401 }) }
  }
  if (roles && !hasRole(user, roles)) {
    return { error: NextResponse.json({ message: "No autorizado" }, { status: 403 }) }
  }
  return { user }
}
