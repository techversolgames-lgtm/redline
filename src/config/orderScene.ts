import type { CatalogProduct } from "./catalog";
import { LEATHER_MATERIALS, THREAD_MATERIALS } from "./materials";
import type { Configuration, ProductId, StyleId } from "../features/configurator/types";
import type { OrderState } from "../features/order/store";

function paintId(source: string) {
  if (THREAD_MATERIALS.some((material) => material.id === source)) return source;
  return LEATHER_MATERIALS.find((material) => material.id === source)?.hex ?? "Black";
}

function otherLeather(order: OrderState) {
  return order.secondary !== "None" && order.secondary !== "-" ? order.secondary : order.leather;
}

export function threadPaintId(order: OrderState, side: "main" | "accent", choice = order.thread) {
  const other = otherLeather(order);
  if (choice === "Matching") return paintId(side === "main" ? order.leather : other);
  if (choice === "Contrasting") return paintId(side === "main" ? other : order.leather);
  if (choice === "Other") return "Black";
  return choice;
}

export function styleFor(order: OrderState, product: ProductId = "shift"): StyleId {
  const custom = order.finishing === "CUSTOM" ? order.custom : "";
  if (order.finishing === "STRIPES") return "stripes";
  if (order.finishing === "RACING") return "racing";
  if (order.finishing === "PIPING") return "piping";
  if (product === "brake" && /STRIPE|FLAG|NISMO|TRD|ALPINA/.test(custom)) return "racing";
  // The contrast shell exposes independent stitches on both sides of each seam.
  if (product === "shift" && (order.finishing === "CUSTOM" || order.finishing === "QUADRUPLE" || order.pleats !== "No")) return "contrast";
  if (order.thread === "Contrasting" || (order.thread === "Matching" && order.leather !== otherLeather(order))) return "contrast";
  return "half";
}

function accentFor(order: OrderState) {
  if (order.finishing === "STRIPES" && order.stripe !== "none" && order.stripe !== "None") return order.stripe;
  if (order.finishing === "RACING" && order.racing !== "none" && order.racing !== "None") return order.racing;
  if (order.finishing === "PIPING" && order.piping !== "none" && order.piping !== "None") return order.piping;
  return order.leather;
}

export function productFor(products: CatalogProduct[]): ProductId {
  const brake = products.some((product) => /ebrake|brake/i.test(`${product.sku} ${product.name}`) && !/shift/i.test(product.sku));
  const shift = products.some((product) => /shift/i.test(product.sku) && !/ebrake/i.test(product.sku));
  return brake && !shift ? "brake" : "shift";
}

export function scenePatch(order: OrderState, products: CatalogProduct[], product = productFor(products)): Partial<Configuration> {
  const secondary = otherLeather(order);
  return {
    product,
    style: styleFor(order, product),
    primaryId: order.leather,
    secondaryId: secondary,
    threadId: threadPaintId(order, "main"),
    threadAccentId: threadPaintId(order, "accent"),
    accentId: accentFor(order),
  };
}
