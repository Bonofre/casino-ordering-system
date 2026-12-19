import { beforeEach, describe, expect, it, vi } from "vitest"

const query = vi.hoisted(() => vi.fn())
vi.mock("@/lib/db", () => ({ db: { query } }))

import { POST } from "@/app/api/order-ratings/route"

const post = (body: unknown) =>
  POST(new Request("http://test/api/order-ratings", { method: "POST", body: JSON.stringify(body) }))

beforeEach(() => {
  query.mockReset()
  query.mockResolvedValue({ rows: [{ id: "r1" }] })
})

describe("POST /api/order-ratings", () => {
  it.each([0, 6])("rechaza la nota %i", async (score) => {
    expect((await post({ orderId: "o1", userId: "u1", score })).status).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it("guarda una nota válida", async () => {
    expect((await post({ orderId: "o1", userId: "u1", score: 5 })).status).toBe(200)
    expect(query).toHaveBeenCalledOnce()
  })
})
