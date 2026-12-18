import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { scenePatch } from "../config/orderScene";
import { useConfigurator } from "../features/configurator/store";
import { useOrder, type Finishing, type OrderState } from "../features/order/store";
import { productsFromCart, type RenderedProduct } from "../preview/cartProducts";
import { FullscreenButton } from "./order/FullscreenButton";
import { ProductViewer } from "./ProductViewer";
import { WheelViewer } from "./WheelViewer";

const FullscreenPreview = lazy(() =>
  import("./order/FullscreenPreview").then((module) => ({ default: module.FullscreenPreview })),
);

const FINISHING = new Set<Finishing>(["none", "QUADRUPLE", "STRIPES", "RACING", "PIPING", "CUSTOM"]);

const FORM_KEYS: Partial<Record<keyof OrderState, string>> = {
  leather: "leather",
  secondary: "twotone",
  thread: "thread",
  layout: "layout",
  finishing: "Finishing",
  quad: "FinishingColorQuad",
  stripe: "FinishingColorStripes",
  racing: "FinishingColorRacing",
  piping: "FinishingColorPiping",
  custom: "FinishingColorCustom",
  pleats: "pleats",
  wheelpadding: "wheelpadding",
  wheeltype: "wheeltype",
  wheelinstall: "wheelinstall",
};

function ProductMark({ id }: { id: RenderedProduct }) {
  if (id === "wheel-cover" || id === "wheel-cover-4") {
    return (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="32" cy="32" r="20" fill="none" stroke="#14120f" strokeWidth="5" />
        <circle cx="32" cy="32" r="8" fill="#14120f" />
        <path d={id === "wheel-cover" ? "M12 32H52M32 32V52" : "M12 32H52M18 47L32 32L46 47"} fill="none" stroke="#14120f" strokeWidth="5" />
      </svg>
    );
  }
  if (id === "armrest") {
    return (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect x="14" y="24" width="36" height="16" rx="8" fill="#14120f" />
      </svg>
    );
  }
  if (id === "handbrake") {
    return (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <path d="M18 46h28M24 46V28l16-8v26" fill="none" stroke="#14120f" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
      <path d="M32 12c8 8 14 16 14 26 0 8-6 14-14 14s-14-6-14-14c0-10 6-18 14-26z" fill="#14120f" />
    </svg>
  );
}

function fieldValue(form: HTMLElement, name: string) {
  const element = (form as HTMLFormElement).elements.namedItem(name) as { value?: string } | null;
  return element && typeof element.value === "string" ? element.value : "";
}

function cartTextFrom(parent: Window, form: HTMLElement) {
  const list = (parent as Window & { prodArr?: Record<string, string> }).prodArr;
  const description = fieldValue(form, "wh") || fieldValue(form, "product");
  if (!list || !Object.keys(list).length) return description;
  const vehicle = description.includes(":") ? description.split(":")[0] : "";
  return [vehicle, ...Object.values(list)].join("\n");
}

function parentForm() {
  try {
    if (window.parent === window) return null;
    const form = window.parent.document.getElementById("OrderForm");
    return form && form.tagName === "FORM" ? (form as HTMLFormElement) : null;
  } catch {
    return null;
  }
}

function writeParentForm(patch: Partial<OrderState>) {
  const form = parentForm();
  if (!form) return;
  for (const [key, value] of Object.entries(patch)) {
    if (typeof value !== "string") continue;
    const name = FORM_KEYS[key as keyof OrderState];
    if (!name) continue;
    const el = form.elements.namedItem(name);
    if (!el) continue;
    if (typeof RadioNodeList !== "undefined" && el instanceof RadioNodeList) {
      const radio = Array.from(el).find((node) => (node as HTMLInputElement).value === value) as HTMLInputElement | undefined;
      if (!radio || radio.checked) continue;
      radio.checked = true;
      radio.dispatchEvent(new Event("change", { bubbles: true }));
      continue;
    }
    const input = el as HTMLInputElement | HTMLSelectElement;
    if (input.value === value) continue;
    input.value = value;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

function setParentFullscreen(open: boolean) {
  try {
    if (window.parent === window) return;
    const doc = window.parent.document;
    let style = doc.getElementById("redline-fs-style") as HTMLStyleElement | null;
    if (!style) {
      style = doc.createElement("style");
      style.id = "redline-fs-style";
      doc.head.appendChild(style);
    }
    style.textContent = `
      #redline-3d-slot iframe.redline-fs-active {
        position: fixed !important;
        inset: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        max-height: 100dvh !important;
        z-index: 2147483000 !important;
        border: 0 !important;
        background: #eceae6 !important;
      }
      body.redline-fs-lock { overflow: hidden !important; }
      /* Hide order-page chrome so Expand is a full product preview, not a page scrap */
      body.redline-fs-lock .aTop,
      body.redline-fs-lock .aTopCenter,
      body.redline-fs-lock .zMenu,
      body.redline-fs-lock .zMenuContainer,
      body.redline-fs-lock .is-fixed,
      body.redline-fs-lock .fixedTotalCenter,
      body.redline-fs-lock .mOrderLeft_Wrap,
      body.redline-fs-lock .mOrderPreviewBox,
      body.redline-fs-lock .mOrderPreviewAll,
      body.redline-fs-lock .__up_sv_pill,
      body.redline-fs-lock #__up_frame,
      body.redline-fs-lock [id^="__up_"],
      body.redline-fs-lock [class^="__up_"],
      body.redline-fs-lock [id^="envlv"],
      body.redline-fs-lock [class*="envolve"],
      body.redline-fs-lock iframe[name^="__privateStripe"],
      body.redline-fs-lock iframe[name^="__up"] {
        display: none !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
    `;
    const iframe = window.frameElement as HTMLIFrameElement | null;
    iframe?.classList.toggle("redline-fs-active", open);
    doc.body.classList.toggle("redline-fs-lock", open);
  } catch {
    /* ignore cross-origin */
  }
}

export function EmbedPreview() {
  const order = useOrder();
  const patch = useConfigurator((state) => state.patch);
  const [cartText, setCartText] = useState("");
  const [shown, setShown] = useState<RenderedProduct>("shift-boot");
  const [fullscreen, setFullscreen] = useState(false);
  const available = productsFromCart(cartText);
  const selectedProduct = available.find((item) => item.id === shown);
  const spokes = selectedProduct?.spokes;
  const audi = /\bAudi\b/i.test(cartText);
  const showStripe = order.finishing === "STRIPES" || order.finishing === "RACING" || order.finishing === "PIPING";

  const bridgedOrder = useMemo(
    () => ({
      ...order,
      set: (next: Partial<OrderState>) => {
        order.set(next);
        writeParentForm(next);
      },
    }),
    [order],
  );

  useEffect(() => {
    const applyPayload = (payload: Partial<OrderState> & { cartText?: string }) => {
      const finishing = payload.finishing;
      const { cartText: nextCart, ...rest } = payload;
      order.set({
        ...rest,
        ...(typeof finishing === "string" && FINISHING.has(finishing as Finishing)
          ? { finishing: finishing as Finishing }
          : {}),
      });
      if (typeof nextCart === "string") setCartText(nextCart);
    };

    const pullFromParentForm = () => {
      const form = parentForm();
      if (!form) return;
      const finishing = fieldValue(form, "Finishing");
      const layout = fieldValue(form, "layout");
      applyPayload({
        leather: fieldValue(form, "leather") || "Black",
        secondary: fieldValue(form, "twotone") || "None",
        thread: fieldValue(form, "thread") || "Red",
        layout: layout === "4-PANEL" || layout === "AXIS" ? layout : "none",
        finishing: FINISHING.has(finishing as Finishing) ? (finishing as Finishing) : "none",
        quad: fieldValue(form, "FinishingColorQuad") || "Red",
        stripe: fieldValue(form, "FinishingColorStripes") || "Red",
        racing: fieldValue(form, "FinishingColorRacing") || "Red",
        piping: fieldValue(form, "FinishingColorPiping") || "Red",
        custom: fieldValue(form, "FinishingColorCustom") || "0",
        pleats: fieldValue(form, "pleats") || "No",
        wheelpadding: fieldValue(form, "wheelpadding") || "No",
        wheeltype: fieldValue(form, "wheeltype") || "WHEEL-IS-LEATHER",
        wheelinstall: fieldValue(form, "wheelinstall") || "No",
        cartText: cartTextFrom(window.parent, form),
      });
    };

    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.type !== "redline-order") return;
      applyPayload(data.payload ?? {});
    };

    pullFromParentForm();
    const form = parentForm();
    form?.addEventListener("change", pullFromParentForm);
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "redline-embed-ready" }, "*");
    return () => {
      form?.removeEventListener("change", pullFromParentForm);
      window.removeEventListener("message", onMessage);
    };
  }, [order.set]);

  useEffect(() => {
    const next = productsFromCart(cartText);
    if (next.some((item) => item.id === shown)) return;
    setShown(next[0]?.id ?? "shift-boot");
  }, [cartText, shown]);

  useEffect(() => {
    patch(scenePatch(useOrder.getState(), [], shown === "handbrake" ? "brake" : "shift"));
  }, [
    order.custom,
    order.finishing,
    order.layout,
    order.leather,
    order.piping,
    order.pleats,
    order.quad,
    order.racing,
    order.secondary,
    order.stripe,
    order.thread,
    order.wheelpadding,
    order.wheeltype,
    patch,
    shown,
  ]);

  useEffect(() => {
    setParentFullscreen(fullscreen);
    return () => setParentFullscreen(false);
  }, [fullscreen]);

  const openFullscreen = () => setFullscreen(true);
  const closeFullscreen = () => setFullscreen(false);

  return (
    <div className="relative h-screen bg-[#eceae6]">
      <div className="absolute top-3 right-3 z-10">
        <FullscreenButton onClick={openFullscreen} />
      </div>
      {available.length > 0 && (
        <div className="absolute top-3 left-3 z-10 flex gap-2">
          {available.map((item) => {
            const selected = shown === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-pressed={selected}
                title={item.label}
                onClick={() => setShown(item.id)}
                className={`h-12 w-12 overflow-hidden rounded-full border-2 bg-[#eceae6] shadow-sm ${
                  selected ? "border-stone-900" : "border-white"
                }`}
              >
                <ProductMark id={item.id} />
              </button>
            );
          })}
        </div>
      )}
      {selectedProduct?.spokes && <WheelViewer spokes={selectedProduct.spokes} audi={audi} />}
      {selectedProduct && (shown === "shift-boot" || shown === "handbrake") && <ProductViewer plain />}
      {selectedProduct && shown === "armrest" && (
        <div className="grid h-full place-items-center px-8 text-center text-sm text-[#555]">
          <p>The page colours are connected. This product still needs its 3D model.</p>
        </div>
      )}

      {fullscreen && (
        <Suspense fallback={null}>
          <FullscreenPreview
            open={fullscreen}
            onClose={closeFullscreen}
            order={bridgedOrder}
            cartText={cartText}
            onCartText={setCartText}
            available={available}
            shown={shown}
            onShow={setShown}
            spokes={spokes}
            audi={audi}
            showStripe={showStripe}
          />
        </Suspense>
      )}
    </div>
  );
}
