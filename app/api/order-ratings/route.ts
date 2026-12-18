// app/api/order-ratings/route.ts
import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { hasRole, requireUser, STAFF } from "@/lib/session"

export async function GET(req: Request) {
  const auth = await requireUser()
  if (auth.error) return auth.error

  try {
    const { searchParams } = new URL(req.url)
    const userId = searchParams.get("userId")
    const orderId = searchParams.get("orderId")

    if (!userId && !orderId) {
      return NextResponse.json(
        { message: "Debes enviar userId o orderId en la query" },
        { status: 400 }
      )
    }

    const isStaff = hasRole(auth.user, STAFF)
    if (userId && userId !== String(auth.user.id) && !isStaff) {
      return NextResponse.json({ message: "No autorizado" }, { status: 403 })
    }

    let rows

    if (orderId) {
      const result = await db.query(
        `SELECT id, "orderId", "userId", score, comment, "createdAt", "updatedAt"
         FROM "OrderRating"
         WHERE "orderId" = $1`,
        [orderId]
      )
      rows = isStaff
        ? result.rows
        : result.rows.filter((r: any) => String(r.userId) === String(auth.user.id))
    } else {
      const result = await db.query(
        `SELECT id, "orderId", "userId", score, comment, "createdAt", "updatedAt"
         FROM "OrderRating"
         WHERE "userId" = $1`,
        [userId]
      )
      rows = result.rows
    }

    return NextResponse.json(rows)
  } catch (error) {
    console.error("GET /api/order-ratings error:", error)
    return NextResponse.json(
      { message: "Error interno al obtener calificaciones" },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  const auth = await requireUser()
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const { orderId, score, comment } = body as {
      orderId?: string
      score?: number
      comment?: string | null
    }

    if (!orderId || typeof score !== "number") {
      return NextResponse.json(
        { message: "orderId y score son obligatorios" },
        { status: 400 }
      )
    }

    if (score < 1 || score > 5) {
      return NextResponse.json(
        { message: "score debe estar entre 1 y 5" },
        { status: 400 }
      )
    }

    // Solo se puede calificar un pedido propio
    const own = await db.query(
      `SELECT id FROM "Order" WHERE id = $1 AND "userId" = $2 LIMIT 1`,
      [orderId, auth.user.id]
    )
    if (own.rows.length === 0) {
      return NextResponse.json({ message: "Pedido no encontrado" }, { status: 404 })
    }

    const result = await db.query(
      `
      INSERT INTO "OrderRating" ("orderId", "userId", score, comment, "createdAt", "updatedAt")
      VALUES ($1, $2, $3, $4, now(), now())
      ON CONFLICT ("orderId", "userId")
      DO UPDATE SET
        score = EXCLUDED.score,
        comment = EXCLUDED.comment,
        "updatedAt" = now()
      RETURNING id, "orderId", "userId", score, comment, "createdAt", "updatedAt"
      `,
      [orderId, auth.user.id, score, comment ?? null]
    )

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("POST /api/order-ratings error:", error)
    return NextResponse.json(
      { message: "Error interno al guardar calificación" },
      { status: 500 }
    )
  }
}