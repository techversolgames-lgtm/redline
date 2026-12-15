import { useEffect, useMemo, useState } from "react";
import { scenePatch } from "../config/orderScene";
import { useConfigurator } from "../features/configurator/store";
import { useOrder } from "../features/order/store";
import { productsFromCart, type RenderedProduct } from "./cartProducts";

export const SAMPLE_CART =
  "Audi A6: shift boot\nsteering wheel cover - 3-spoke\nsteering wheel cover - 4-spoke\narmrest cover\nebrake boot";

export function useOrderPreview(initialCart = SAMPLE_CART) {
  const order = useOrder();
  const patch = useConfigurator((state) => state.patch);
  const [cartText, setCartText] = useState(initialCart);
  const available = useMemo(() => productsFromCart(cartText), [cartText]);
  const [shown, setShown] = useState<RenderedProduct>("shift-boot");
  const selected = available.find((item) => item.id === shown);
  const spokes = selected?.spokes;
  const audi = /\bAudi\b/i.test(cartText);
  const showStripe = order.finishing === "STRIPES" || order.finishing === "RACING" || order.finishing === "PIPING";

  useEffect(() => {
    patch(scenePatch(order, [], shown === "handbrake" ? "brake" : "shift"));
  }, [order, patch, shown]);

  useEffect(() => {
    if (available.some((item) => item.id === shown)) return;
    setShown(available[0]?.id ?? "shift-boot");
  }, [available, shown]);

  return {
    order,
    cartText,
    setCartText,
    available,
    shown,
    setShown,
    spokes,
    audi,
    showStripe,
    selected,
  };
}
