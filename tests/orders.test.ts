import { beforeEach, describe, expect, it, vi } from "vitest"

const query = vi.hoisted(() => vi.fn())
vi.mock("@/lib/db", () => ({ db: { query } }))

import { POST } from "@/app/api/orders/route"

const post = (body: unknown) =>
  POST(new Request("http://test/api/orders", { method: "POST", body: JSON.stringify(body) }))

const insertOrder = () => query.mock.calls.find(([sql]) => sql.includes('INSERT INTO "Order"'))

beforeEach(() => {
  query.mockReset()
  query.mockImplementation(async (sql: string, params: any[]) => {
    if (sql.includes('FROM "MenuItem"')) {
      return { rows: [{ id_text: "m1", id: "m1", name: "Cazuela", price: 4000 }] }
    }
    if (sql.includes('INSERT INTO "Order"')) return { rows: [{ id: "o1", total: params[2] }] }
    return { rows: [] }
  })
})

describe("POST /api/orders", () => {
  it("rechaza un pedido sin productos", async () => {
    expect((await post({ userId: "u1", items: [] })).status).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it("usa el precio de la base y no el que manda el cliente", async () => {
    const res = await post({ userId: "u1", items: [{ menuItemId: "m1", quantity: 2, name: "Cazuela", price: 1 }] })
    expect(res.status).toBe(200)
    expect((await res.json()).total).toBe(8000)
  })

  it("rechaza un producto desconocido sin nombre ni precio", async () => {
    expect((await post({ userId: "u1", items: [{ menuItemId: "nada", quantity: 1 }] })).status).toBe(400)
    expect(insertOrder()).toBeUndefined()
  })

  it("rechaza reservas a más de 3 días", async () => {
    const scheduledAt = new Date(Date.now() + 5 * 86_400_000).toISOString()
    const res = await post({ userId: "u1", items: [{ menuItemId: "m1", quantity: 1 }], scheduledAt })
    expect(res.status).toBe(400)
    expect(insertOrder()).toBeUndefined()
  })

  it("deja pendiente el pago en efectivo", async () => {
    await post({ userId: "u1", items: [{ menuItemId: "m1", quantity: 1 }], paymentMethod: "cash" })
    expect(insertOrder()?.[1][4]).toBe("pending")
  })
})
