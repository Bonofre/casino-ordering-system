import { beforeEach, describe, expect, it, vi } from "vitest"

const query = vi.hoisted(() => vi.fn())
const jar = vi.hoisted(() => new Map<string, string>())
vi.mock("@/lib/db", () => ({ db: { query } }))
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => jar.set(name, value),
  }),
}))

import { POST } from "@/app/api/orders/route"
import { startSession } from "@/lib/session"

const post = (body: unknown) =>
  POST(new Request("http://test/api/orders", { method: "POST", body: JSON.stringify(body) }))

const insertOrder = () => query.mock.calls.find(([sql]) => sql.includes('INSERT INTO "Order"'))

beforeEach(async () => {
  jar.clear()
  await startSession("u1")
  query.mockReset()
  query.mockImplementation(async (sql: string, params: any[]) => {
    if (sql.includes('FROM "User"')) return { rows: [{ id: params[0], role: "student" }] }
    if (sql.includes('FROM "MenuItem"')) {
      return { rows: [{ id_text: "m1", id: "m1", name: "Cazuela", price: 4000 }] }
    }
    if (sql.includes('INSERT INTO "Order"')) return { rows: [{ id: "o1", total: params[2] }] }
    return { rows: [] }
  })
})

describe("POST /api/orders", () => {
  it("rechaza un pedido sin productos", async () => {
    expect((await post({ items: [] })).status).toBe(400)
    expect(insertOrder()).toBeUndefined()
  })

  it("exige iniciar sesión", async () => {
    jar.clear()
    expect((await post({ items: [{ menuItemId: "m1", quantity: 1 }] })).status).toBe(401)
    expect(insertOrder()).toBeUndefined()
  })

  it("rechaza una sesión con la firma alterada", async () => {
    const [, signature] = jar.get("te_session")!.split(".")
    const payload = Buffer.from(JSON.stringify({ userId: "otro", exp: 9999999999 })).toString("base64url")
    jar.set("te_session", `${payload}.${signature}`)
    expect((await post({ items: [{ menuItemId: "m1", quantity: 1 }] })).status).toBe(401)
  })

  it("guarda el pedido a nombre de quien inició sesión", async () => {
    await post({ userId: "otro", items: [{ menuItemId: "m1", quantity: 1 }] })
    expect(insertOrder()?.[1][0]).toBe("u1")
  })

  it("usa el precio de la base y no el que manda el cliente", async () => {
    const res = await post({ items: [{ menuItemId: "m1", quantity: 2, name: "Cazuela", price: 1 }] })
    expect(res.status).toBe(200)
    expect((await res.json()).total).toBe(8000)
  })

  it("rechaza un producto que no está en el menú, aunque traiga nombre y precio", async () => {
    const items = [{ menuItemId: "nada", quantity: 1, name: "Cazuela", price: 1 }]
    expect((await post({ items })).status).toBe(400)
    expect(insertOrder()).toBeUndefined()
  })

  it("rechaza reservas a más de 3 días", async () => {
    const scheduledAt = new Date(Date.now() + 5 * 86_400_000).toISOString()
    const res = await post({ items: [{ menuItemId: "m1", quantity: 1 }], scheduledAt })
    expect(res.status).toBe(400)
    expect(insertOrder()).toBeUndefined()
  })

  it("deja pendiente el pago en efectivo", async () => {
    await post({ items: [{ menuItemId: "m1", quantity: 1 }], paymentMethod: "cash" })
    expect(insertOrder()?.[1][4]).toBe("pending")
  })
})
