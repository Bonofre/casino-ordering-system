import { describe, expect, it } from "vitest"
import { getTodayMenu, mockMenuItems } from "@/lib/data"

describe("menú de ejemplo", () => {
  it("no repite ids", () => {
    expect(new Set(mockMenuItems.map((i) => i.id)).size).toBe(mockMenuItems.length)
  })

  it("tiene nombre y precio válido en todos los productos", () => {
    for (const item of mockMenuItems) {
      expect(item.name).toBeTruthy()
      expect(item.price).toBeGreaterThan(0)
    }
  })

  it("devuelve el menú con la fecha de hoy", () => {
    expect(getTodayMenu().date).toBe(new Date().toISOString().slice(0, 10))
  })
})
