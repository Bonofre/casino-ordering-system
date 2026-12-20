import { describe, expect, it } from "vitest"
import { syncCart } from "@/lib/cart"
import type { MenuItem } from "@/lib/types"

const item = (patch: Partial<MenuItem> = {}): MenuItem => ({
  id: "m1", name: "Cazuela", category: "principal", price: 4000, available: true, remaining: null, ...patch,
})

describe("syncCart", () => {
  it("saca lo que ya no está en el menú o está agotado", () => {
    const cart = [{ menuItem: item({ id: "viejo" }), quantity: 1 }, { menuItem: item(), quantity: 1 }]
    expect(syncCart(cart, [item({ available: false, remaining: 0 })])).toEqual([])
  })

  it("actualiza el precio", () => {
    expect(syncCart([{ menuItem: item({ price: 1 }), quantity: 2 }], [item()])[0].menuItem.price).toBe(4000)
  })

  it("baja la cantidad a lo que queda", () => {
    expect(syncCart([{ menuItem: item(), quantity: 5 }], [item({ remaining: 2 })])[0].quantity).toBe(2)
  })
})
