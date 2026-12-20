import type { CartItem, MenuItem } from "@/lib/types"

/** No deja pedir más unidades que las que quedan (sin cupo definido no hay tope). */
export const clampQuantity = (item: MenuItem, quantity: number) =>
  item.remaining == null ? quantity : Math.min(quantity, item.remaining)

/** Ajusta un carrito guardado al menú vigente: precios al día y sin productos que ya no están. */
export function syncCart(cart: CartItem[], menu: MenuItem[]): CartItem[] {
  const byId = new Map(menu.map((item) => [item.id, item]))
  return cart.flatMap((cartItem) => {
    const menuItem = byId.get(cartItem.menuItem.id)
    if (!menuItem?.available) return []
    const quantity = clampQuantity(menuItem, cartItem.quantity)
    return quantity > 0 ? [{ ...cartItem, menuItem, quantity }] : []
  })
}
