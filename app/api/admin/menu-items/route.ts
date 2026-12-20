export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

// Asegura que exista un registro en "MenuDay" para la fecha
async function ensureMenuDayId(date: string) {
  const { rows } = await db.query(
    `SELECT id FROM "MenuDay" WHERE "dayDate"::date = $1::date`,
    [date]
  )
  if (rows.length) return rows[0].id
  const insert = await db.query(
    `INSERT INTO "MenuDay" ("dayDate") VALUES ($1::date) RETURNING id`,
    [date]
  )
  return insert.rows[0].id
}

export async function POST(req: Request) {
  const auth = await requireUser(["admin"])
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const date = body.date || new Date().toISOString().slice(0, 10)
    const menuDayId = await ensureMenuDayId(date)

    const {
      name,
      category = "principal",
      price = 0,
      available = true,
      dailyLimit = null, // null = sin límite
      ingredients = [],
      imageUrl = null,
    } = body

    if (!name)
      return NextResponse.json({ message: "Falta nombre del producto" }, { status: 400 })

    const query = `
      INSERT INTO "MenuItem"
      ("menuDayId", name, category, price, available, "dailyLimit", ingredients, "imageUrl")
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING id, "menuDayId", name, category, price, available, "dailyLimit", ingredients, "imageUrl"
    `
    const values = [
      menuDayId,
      name,
      category,
      Number(price),
      available,
      dailyLimit === null ? null : Number(dailyLimit),
      JSON.stringify(ingredients),
      imageUrl,
    ]

    const { rows } = await db.query(query, values)
    return NextResponse.json(rows[0], { status: 201 })
  } catch (e: any) {
    console.error("Error creando producto:", e)
    return NextResponse.json({ message: e?.message ?? "Error interno" }, { status: 500 })
  }
}
