export type RenderedProduct = "shift-boot" | "wheel-cover" | "wheel-cover-4" | "armrest" | "handbrake";

export interface CartPreviewProduct {
  id: RenderedProduct;
  label: string;
  spokes?: 3 | 4;
}

const RULES: { id: RenderedProduct; label: string; test: RegExp }[] = [
  { id: "shift-boot", label: "Shift boot", test: /shift boot/i },
  { id: "armrest", label: "Armrest", test: /armrest/i },
  { id: "handbrake", label: "Handbrake", test: /hand\s*brake|e-?brake/i },
];

export function productsFromCart(cartText: string): CartPreviewProduct[] {
  const products: CartPreviewProduct[] = [];
  for (const { id, label, test } of RULES) {
    if (test.test(cartText)) products.push({ id, label });
    if (id !== "shift-boot") continue;
    const wheels = cartText.split(/[\n+,;]/).filter((line) => /steering wheel|wheel cover/i.test(line));
    if (!wheels.length) continue;
    const three = wheels.some((line) => /\b(?:3|three)[ -]?spoke/i.test(line));
    const four = wheels.some((line) => /\b(?:4|four)[ -]?spoke/i.test(line));
    if (three || !four) products.push({ id: "wheel-cover", label: three ? "Steering wheel · 3-spoke" : "Steering wheel", spokes: 3 });
    if (four) products.push({ id: "wheel-cover-4", label: "Steering wheel · 4-spoke", spokes: 4 });
  }
  return products;
}
