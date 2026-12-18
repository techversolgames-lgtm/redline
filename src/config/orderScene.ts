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

/** Double racing stripes only on front-to-back (2-panel / AXIS / default), not 4-panel. */
export function racingLayoutAllowed(order: OrderState) {
  return order.layout !== "4-PANEL";
}

function twoTone(order: OrderState) {
  return otherLeather(order) !== order.leather;
}

/** Explicit customer layout choice (not factory default). */
function layoutChosen(order: OrderState) {
  return order.layout === "4-PANEL" || order.layout === "AXIS";
}

/**
 * 4-PANEL → four panels (contrast shell).
 * AXIS → true 2-panel left/right shell.
 */
function panelBase(order: OrderState, product: ProductId): StyleId {
  if (order.layout === "4-PANEL") return "contrast";
  if (order.layout === "AXIS") return product === "shift" ? "axis" : "half";
  if (product === "shift" && (order.finishing === "CUSTOM" || order.finishing === "QUADRUPLE" || order.pleats !== "No")) {
    return "contrast";
  }
  if (order.thread === "Contrasting" || (order.thread === "Matching" && twoTone(order))) return "contrast";
  return "half";
}

function needsPanelShell(order: OrderState) {
  return layoutChosen(order) || twoTone(order);
}

/**
 * Base boot/handbrake shell.
 * When layout is chosen, always use 2-panel or 4-panel shell; stripe/piping overlays sit on top.
 */
export function styleFor(order: OrderState, product: ProductId = "shift"): StyleId {
  const custom = order.finishing === "CUSTOM" ? order.custom : "";
  const finish = order.finishing;

  // True 2-panel shell only — no 4-panel stripe/racing/piping GLBs (wrong seams/UVs).
  if (order.layout === "AXIS" && product === "shift") return "axis";

  if (finish === "STRIPES" || finish === "RACING" || finish === "PIPING") {
    if (needsPanelShell(order)) {
      if (finish === "RACING" && !racingLayoutAllowed(order)) return panelBase(order, product);
      return panelBase(order, product);
    }
    if (finish === "STRIPES") return "stripes";
    if (finish === "RACING") return racingLayoutAllowed(order) ? "racing" : panelBase(order, product);
    return "piping";
  }

  if (product === "brake" && /STRIPE|FLAG|NISMO|TRD|ALPINA/.test(custom)) return "racing";
  return panelBase(order, product);
}

/**
 * Stripe / racing / piping meshes merged onto a 4-panel / two-tone shell.
 * Never overlay 4-panel finish meshes onto the true 2-panel (AXIS) shell —
 * UVs and seams do not match and produce the glitched stripes/threads.
 */
export function finishOverlayStyle(order: OrderState, product: ProductId = "shift"): StyleId | null {
  if (product !== "shift") return null;
  if (order.layout === "AXIS") return null;
  if (!needsPanelShell(order)) return null;
  if (order.finishing === "STRIPES") return "stripes";
  if (order.finishing === "RACING" && racingLayoutAllowed(order)) return "racing";
  if (order.finishing === "PIPING") return "piping";
  return null;
}

/** Finishes that need dedicated 2-panel GLBs (not ready yet on AXIS). */
export function axisFinishBlocked(finishing: OrderState["finishing"]) {
  return finishing === "STRIPES" || finishing === "RACING" || finishing === "PIPING" || finishing === "QUADRUPLE" || finishing === "CUSTOM";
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
