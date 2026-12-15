import type { Quote, QuoteLine } from "./pricing";
import type { CatalogProduct } from "./catalog";
import type { OrderState } from "../features/order/store";

const TIERS: [number, number][] = [
  [0, 0],
  [50, 10],
  [150, 15],
  [200, 20],
  [300, 25],
  [400, 30],
];

const NAPPA = new Set(["Black NAPPA", "Black NAPPA PRF", "Grabber blue NAPPA"]);
const ALCANTARA = new Set(["ALC 9040", "ALC 9002", "ALC 9052", "ALC 4996", "ALC 7586"]);

const CUSTOM_PERCENT: Record<string, number> = {
  "M-STITCH 1": 15,
  "M-STITCH 2": 15,
  "M-STITCH 3": 15,
  "M-STITCH 4": 15,
  "M-STITCH 5": 30,
  "DIAMOND STITCHING": 25,
  BASEBALL: 50,
  "NISMO STRIPES": 30,
  "TRD STRIPES 1": 30,
  "TRD STRIPES 2": 30,
  GERMANFLAG: 30,
  ITALIANFLAG: 30,
  "R-W-B-STRIPES": 30,
};

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function discountPercent(base: number) {
  let discount = 0;
  for (const [threshold, percent] of TIERS) {
    if (base >= threshold) discount = percent;
  }
  return discount;
}

function materialPremium(primary: string, secondary: string) {
  const two = secondary !== "None" && secondary !== "-" && secondary !== primary;
  let premium = 0;
  if (NAPPA.has(primary)) premium += two ? 15 : 30;
  if (ALCANTARA.has(primary)) premium += two ? 25 : 50;
  if (two && NAPPA.has(secondary)) premium += 15;
  if (two && ALCANTARA.has(secondary)) premium += 25;
  return premium;
}

function finishPremium(order: OrderState) {
  if (order.finishing === "STRIPES") return 15;
  if (order.finishing === "PIPING") return 20;
  if (order.finishing === "RACING") return 30;
  if (order.finishing === "CUSTOM") return CUSTOM_PERCENT[order.custom] ?? 0;
  return 0;
}

function named(products: CatalogProduct[], pattern: RegExp) {
  return products.some((product) => pattern.test(`${product.name} ${product.sku}`));
}

export function buildOrderQuote(order: OrderState, products: CatalogProduct[]): Quote {
  const chosen = products.filter((product) => order.qty[product.sku] > 0);
  const base = chosen.reduce((sum, product) => sum + product.price, 0);
  if (base <= 0) {
    return { lines: [], total: 0 };
  }

  const discount = discountPercent(base);
  const premium = materialPremium(order.leather, order.secondary) + finishPremium(order);
  const discountedBase = roundMoney((base * (100 - discount)) / 100);
  const withPremium = roundMoney((base * (100 - discount + premium)) / 100);
  const scale = (amount: number) => roundMoney((amount * (100 - discount)) / 100);

  const extras: QuoteLine[] = [];
  const two = order.secondary !== "None" && order.secondary !== "-" && order.secondary !== order.leather;
  if (two) extras.push({ label: "Two-tone", detail: "Second leather colour", amount: 3 });
  if (order.finishing === "QUADRUPLE") extras.push({ label: "Quadruple thread", detail: "Outside stitch row", amount: 9 });
  if (order.layout !== "none") extras.push({ label: "Boot layout", detail: order.layout === "4-PANEL" ? "4-panel X" : "Front-to-back axis", amount: 9 });
  if (order.shiftmod !== "0" && named(chosen, /boot/i)) {
    extras.push({ label: "Boot length", detail: `${order.shiftmod} in from stock`, amount: 9 });
  }
  if (order.thread === "Other") extras.push({ label: "Custom thread", detail: "Colour matched from a sample", amount: 19 });
  if (order.finishing === "CUSTOM" && order.custom === "ALPINA") extras.push({ label: "Alpina stitching", detail: "Special style", amount: 9 });
  if (order.embroidery !== "No") {
    const embroidery: Record<string, number> = { "1": 24, "2": 39, "3": 59, "4": 79, "5": 99 };
    extras.push({ label: "Embroidery", detail: `On ${order.embroideryQty} item${order.embroideryQty === "1" ? "" : "s"}`, amount: embroidery[order.embroideryQty] ?? 0 });
  }
  if (named(chosen, /armrest/i) && order.padding !== "No") {
    extras.push({ label: "Armrest padding", detail: order.padding, amount: order.padding === "1+1/8" ? 29 : 19 });
  }
  if (named(chosen, /armrest|door panel|insert/i) && order.pleats !== "No") {
    extras.push({ label: "Pleats", detail: order.pleats === "DIAMOND" ? "Diamond" : "Parallel", amount: order.pleats === "DIAMOND" ? 29 : 19 });
  }
  if (named(chosen, /wheel/i) && order.wheelpadding !== "No") {
    const wheel: Record<string, [string, number]> = {
      PADDING: ["Padding", 49],
      THUMBGRIPS: ["Thumb grips", 49],
      "P+T": ["Padding and thumb grips", 99],
    };
    const [detail, amount] = wheel[order.wheelpadding] ?? ["Add-on", 0];
    extras.push({ label: "Wheel cover", detail, amount });
  }
  if (named(chosen, /wheel/i) && order.wheelinstall === "Yes") {
    extras.push({
      label: "Wheel installation",
      detail: order.wheelpadding === "No" ? "Basic wrap" : "Wrap with add-ons",
      amount: order.wheelpadding === "No" ? 189 : 239,
    });
  }
  if (order.accents !== "0") extras.push({ label: "Headrest accents", detail: `${order.accents} pieces`, amount: order.accents === "4" ? 108 : 58 });
  if (order.seatbeltpads !== "0") extras.push({ label: "Seatbelt pads", detail: `${order.seatbeltpads} pieces`, amount: order.seatbeltpads === "4" ? 68 : 38 });
  if (order.lumbarpads !== "0") extras.push({ label: "Lumbar pads", detail: `${order.lumbarpads} piece${order.lumbarpads === "1" ? "" : "s"}`, amount: order.lumbarpads === "2" ? 159 : 89 });

  const lines: QuoteLine[] = chosen.map((product) => ({
    label: product.name,
    detail: product.sku,
    amount: product.price,
  }));
  if (discount > 0) {
    lines.push({ label: "Volume discount", detail: `${discount}% off the product subtotal`, amount: roundMoney(discountedBase - base) });
  }
  if (premium > 0) {
    lines.push({ label: "Material and style", detail: `${premium}% on the discounted subtotal`, amount: roundMoney(withPremium - discountedBase) });
  }
  for (const extra of extras) {
    if (extra.amount > 0) lines.push({ ...extra, amount: scale(extra.amount) });
  }
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.amount, 0));
  const shipping = order.shipping === "FEDEX" ? 14.95 : 0;
  if (shipping > 0) lines.push({ label: "FedEx", detail: "4–5 working days", amount: shipping });
  const tax = roundMoney((subtotal + shipping) * 0.075);
  if (tax > 0) lines.push({ label: "Estimated tax", detail: "7.5%, same rate as the live order form", amount: tax });
  return { lines, total: roundMoney(subtotal + shipping + tax) };
}
