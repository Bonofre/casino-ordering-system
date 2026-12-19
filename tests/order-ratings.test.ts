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

import { POST } from "@/app/api/order-ratings/route"
import { startSession } from "@/lib/session"

const post = (body: unknown) =>
  POST(new Request("http://test/api/order-ratings", { method: "POST", body: JSON.stringify(body) }))

const inserted = () => query.mock.calls.some(([sql]) => sql.includes('INSERT INTO "OrderRating"'))

beforeEach(async () => {
  jar.clear()
  await startSession("u1")
  query.mockReset()
  query.mockResolvedValue({ rows: [{ id: "u1", role: "student", userId: "u1" }], rowCount: 1 })
})

describe("POST /api/order-ratings", () => {
  it.each([0, 6])("rechaza la nota %i", async (score) => {
    expect((await post({ orderId: "o1", score })).status).toBe(400)
    expect(inserted()).toBe(false)
  })

  it("guarda una nota válida", async () => {
    expect((await post({ orderId: "o1", score: 5 })).status).toBe(200)
    expect(inserted()).toBe(true)
  })
})
