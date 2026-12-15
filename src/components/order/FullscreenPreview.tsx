import { useEffect, useState } from "react";
import type { CartPreviewProduct, RenderedProduct } from "../../preview/cartProducts";
import type { OrderState } from "../../features/order/store";
import { OrderParamsForm } from "./OrderParamsForm";
import { MaterialStrip, ProductStage } from "./ProductStage";

export function FullscreenPreview({
  open,
  onClose,
  order,
  cartText,
  onCartText,
  available,
  shown,
  onShow,
  spokes,
  audi,
  showStripe,
}: {
  open: boolean;
  onClose: () => void;
  order: OrderState;
  cartText: string;
  onCartText: (value: string) => void;
  available: CartPreviewProduct[];
  shown: RenderedProduct;
  onShow: (id: RenderedProduct) => void;
  spokes?: 3 | 4;
  audi: boolean;
  showStripe: boolean;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (!open) return;
    setSidebarOpen(true);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-3 text-[#222] sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Product preview"
        onClick={(event) => event.stopPropagation()}
        className="flex h-[min(860px,92vh)] w-[min(1180px,96vw)] overflow-hidden rounded-2xl bg-[#f7f5f1] shadow-[0_24px_80px_rgba(0,0,0,0.45)] ring-1 ring-black/10"
      >
        {sidebarOpen && (
          <aside className="flex w-[min(320px,88vw)] shrink-0 flex-col border-r border-[#e4e0d8] bg-[#1c1a17] text-white">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-3">
              <div>
                <p className="text-[10px] tracking-[0.2em] text-white/50 uppercase">Preview</p>
                <p className="text-sm font-semibold">Parameters</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-full bg-white/10 px-2.5 py-1.5 text-xs hover:bg-white/15"
                  title="Hide parameters"
                >
                  Hide
                </button>
                <button type="button" onClick={onClose} className="rounded-full bg-white/10 px-2.5 py-1.5 text-xs hover:bg-white/15">
                  Close
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 text-[#f3efe8] [&_input]:accent-[#cc1a1a] [&_select]:border-[#4a463f] [&_select]:bg-[#2a2723] [&_select]:text-[#f3efe8] [&_textarea]:border-[#4a463f] [&_textarea]:bg-[#2a2723] [&_textarea]:text-[#f3efe8]">
              <OrderParamsForm
                order={order}
                cartText={cartText}
                onCartText={onCartText}
                shown={shown}
                spokes={spokes}
                showStripe={showStripe}
                compact
                namePrefix="fs-"
              />
            </div>
            <div className="border-t border-white/10 p-3">
              <MaterialStrip order={order} showStripe={showStripe} />
            </div>
          </aside>
        )}

        <div className="relative flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-[#e4e0d8] bg-white/80 px-3 py-2.5 backdrop-blur">
            <div className="flex items-center gap-2">
              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="rounded-full border border-[#d9d3c8] bg-white px-3 py-1.5 text-xs shadow-sm hover:bg-[#faf8f5]"
                >
                  Show parameters
                </button>
              )}
              <p className="text-sm font-semibold text-[#222]">3D preview</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#d9d3c8] bg-white px-3 py-1.5 text-xs shadow-sm hover:bg-[#faf8f5]"
            >
              Close Esc
            </button>
          </div>
          <div className="relative min-h-0 flex-1 p-3">
            <ProductStage
              available={available}
              shown={shown}
              onShow={onShow}
              spokes={spokes}
              audi={audi}
              className="h-full rounded-xl"
              overlayClassName="absolute top-3 left-3 right-3 z-10"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function FullscreenButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#d9d3c8] bg-white px-3 py-1.5 text-xs text-[#222] shadow-sm hover:bg-[#faf8f5] ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M8 4H4v4M16 4h4v4M8 20H4v-4M16 20h4v-4" />
      </svg>
      Expand
    </button>
  );
}
