// Carga el menú de ejemplo (lib/data.ts) como menú de hoy.
// Uso: npm run seed:menu  |  npm run seed:menu:30
import { existsSync } from "node:fs"
import { PrismaClient } from "@prisma/client"
import { mockMenuItems } from "../lib/data"

if (existsSync(".env")) process.loadEnvFile(".env")

const limitArg = process.argv.find((a) => a.startsWith("--limit="))
const limit = limitArg ? Number(limitArg.split("=")[1]) : mockMenuItems.length
if (!Number.isInteger(limit) || limit < 1) {
  console.error("--limit debe ser un entero mayor que 0")
  process.exit(1)
}

const prisma = new PrismaClient()

async function main() {
  // Misma fecha (UTC) que usa /api/menu-day por defecto
  const dayDate = new Date(new Date().toISOString().slice(0, 10))
  const day = await prisma.menuDay.upsert({ where: { dayDate }, create: { dayDate }, update: {} })

  // No duplica los productos que ya están en el menú de hoy
  const existing = await prisma.menuItem.findMany({ where: { menuDayId: day.id }, select: { name: true } })
  const names = new Set(existing.map((i) => i.name))
  const items = mockMenuItems.slice(0, limit).filter((i) => !names.has(i.name))

  const { count } = await prisma.menuItem.createMany({
    data: items.map((i) => ({
      menuDayId: day.id,
      name: i.name,
      description: i.description,
      category: i.category,
      price: i.price,
      image: i.image,
      available: i.available ?? true,
      ingredients: i.ingredients ?? [],
    })),
  })
  console.log(`Menú de hoy: ${count} productos agregados, ${names.size} ya existían`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
