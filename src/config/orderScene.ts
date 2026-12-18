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

/** Racing stripes only on front-to-back (AXIS / default), not 4-panel. */
export function racingLayoutAllowed(order: OrderState) {
  return order.layout !== "4-PANEL";
}

function twoTone(order: OrderState) {
  return otherLeather(order) !== order.leather;
}

function panelBase(order: OrderState, product: ProductId): StyleId {
  if (order.layout === "4-PANEL") return "contrast";
  if (order.layout === "AXIS") return "half";
  if (product === "shift" && (order.finishing === "CUSTOM" || order.finishing === "QUADRUPLE" || order.pleats !== "No")) {
    return "contrast";
  }
  if (order.thread === "Contrasting" || (order.thread === "Matching" && twoTone(order))) return "contrast";
  return "half";
}

/**
 * Base boot/handbrake shell. When two-tone + stripes/racing/piping, keep a
 * half/contrast shell so Leather_Accent stays; finish meshes come from overlay.
 */
export function styleFor(order: OrderState, product: ProductId = "shift"): StyleId {
  const custom = order.finishing === "CUSTOM" ? order.custom : "";
  const finish = order.finishing;

  if (finish === "STRIPES" || finish === "RACING" || finish === "PIPING") {
    if (twoTone(order)) return panelBase(order, product);
    if (finish === "STRIPES") return "stripes";
    if (finish === "RACING") return racingLayoutAllowed(order) ? "racing" : panelBase(order, product);
    return "piping";
  }

  if (product === "brake" && /STRIPE|FLAG|NISMO|TRD|ALPINA/.test(custom)) return "racing";
  return panelBase(order, product);
}

/**
 * Stripe / racing / piping GLB to merge onto a two-tone base shell.
 * Null when the base style already is that finish GLB.
 */
export function finishOverlayStyle(order: OrderState, product: ProductId = "shift"): StyleId | null {
  if (product !== "shift") return null;
  if (!twoTone(order)) return null;
  if (order.finishing === "STRIPES") return "stripes";
  if (order.finishing === "RACING" && racingLayoutAllowed(order)) return "racing";
  if (order.finishing === "PIPING") return "piping";
  return null;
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
