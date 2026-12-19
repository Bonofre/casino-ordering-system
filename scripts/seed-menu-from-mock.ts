// Carga el menú de ejemplo (lib/data.ts) como menú de hoy.
// Uso: npm run seed:menu  |  npm run seed:menu:30
import { existsSync } from "node:fs"
import { Pool } from "pg"
import { mockMenuItems } from "../lib/data"

if (existsSync(".env")) process.loadEnvFile(".env")

const limitArg = process.argv.find((a) => a.startsWith("--limit="))
const limit = limitArg ? Number(limitArg.split("=")[1]) : mockMenuItems.length
if (!Number.isInteger(limit) || limit < 1) {
  console.error("--limit debe ser un entero mayor que 0")
  process.exit(1)
}

const db = new Pool({ connectionString: process.env.DATABASE_URL })

async function main() {
  // Misma fecha (UTC) que usa /api/menu-day por defecto
  const today = new Date().toISOString().slice(0, 10)
  await db.query(`INSERT INTO "MenuDay" ("dayDate") VALUES ($1::date) ON CONFLICT DO NOTHING`, [today])
  const { rows: days } = await db.query(`SELECT id FROM "MenuDay" WHERE "dayDate"::date = $1::date LIMIT 1`, [today])
  const menuDayId = days[0].id

  // No duplica los productos que ya están en el menú de hoy
  const { rows: existing } = await db.query(`SELECT name FROM "MenuItem" WHERE "menuDayId" = $1`, [menuDayId])
  const names = new Set(existing.map((r) => r.name))
  const items = mockMenuItems.slice(0, limit).filter((i) => !names.has(i.name))

  for (const i of items) {
    await db.query(
      `INSERT INTO "MenuItem" ("menuDayId", name, description, category, price, image, available, ingredients)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [menuDayId, i.name, i.description ?? null, i.category, i.price, i.image ?? null, i.available ?? true, JSON.stringify(i.ingredients ?? [])]
    )
  }
  console.log(`Menú de hoy: ${items.length} productos agregados, ${names.size} ya existían`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => db.end())
