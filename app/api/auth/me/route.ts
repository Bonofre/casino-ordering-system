// app/api/auth/me/route.ts
import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"

export async function GET() {
  const auth = await requireUser()
  if (auth.error) return auth.error

  return NextResponse.json(auth.user)
}
