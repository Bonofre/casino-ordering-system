// app/api/payments/junaeb/confirm/route.ts
import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser, STAFF } from "@/lib/session"

// Espera un JSON como:
// {
//   "orderNumber": "ORD-20251031-1230-07",
//   "approved": true,            // o false
//   "authCode": "JNB-ABC123",    // opcional
//   "amount": 5990               // opcional
// }
export async function POST(req: Request) {
  const auth = await requireUser(STAFF)
  if (auth.error) return auth.error

  try {
    const data = (await req.json()) as {
      orderNumber?: string
      approved?: boolean
      authCode?: string
      amount?: number
    }

    if (!data?.orderNumber) {
      return NextResponse.json({ ok: false, error: "orderNumber requerido" }, { status: 400 })
    }

    const found = await db.query(
      `SELECT id FROM "Order" WHERE "orderNumber" = $1 LIMIT 1;`,
      [data.orderNumber]
    )
    const order = found.rows[0]

    if (!order) {
      return NextResponse.json({ ok: false, error: "Orden no encontrada" }, { status: 404 })
    }

    // Rechazo desde caja/POS → usar PaymentStatus.failed y método en minúscula
    if (data.approved === false) {
      await db.query(
        `UPDATE "Order"
         SET status = 'cancelled', "paymentStatus" = 'failed', "paymentMethod" = 'junaeb'
         WHERE id = $1;`,
        [order.id]
      )
      return NextResponse.json({ ok: true, state: "failed" })
    }

    // Aprobación → paid + status confirmado
    if (data.approved === true) {
      await db.query(
        `UPDATE "Order"
         SET status = 'confirmed', "paymentStatus" = 'paid', "paymentMethod" = 'junaeb'
         WHERE id = $1;`,
        [order.id]
      )
      return NextResponse.json({ ok: true, state: "paid" })
    }

    // Si no viene approved true/false
    return NextResponse.json({ ok: false, error: "Parámetro approved requerido (true/false)" }, { status: 400 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ ok: false, error: "Error interno" }, { status: 500 })
  }
}
