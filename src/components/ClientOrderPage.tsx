import { lazy, Suspense, useState } from "react";
import { useOrderPreview } from "../preview/useOrderPreview";
import { FullscreenButton } from "./order/FullscreenButton";
import { OrderParamsForm } from "./order/OrderParamsForm";
import { MaterialStrip, ProductStage } from "./order/ProductStage";

const FullscreenPreview = lazy(() =>
  import("./order/FullscreenPreview").then((module) => ({ default: module.FullscreenPreview })),
);

export function ClientOrderPage() {
  const state = useOrderPreview();
  const [fullscreen, setFullscreen] = useState(false);

  return (
    <div className="h-full overflow-y-auto bg-white text-[#222]">
      <header className="border-b border-[#e4e0d8] bg-[#faf8f5] px-6 py-4">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm tracking-[0.22em] uppercase">
            <span className="font-semibold text-[#cc1a1a]">Redline</span>Goods
          </p>
          <h1 className="mt-1 text-xl">Order your shift boots and steering wheel covers</h1>
        </div>
      </header>

      <div className="mx-auto grid h-[calc(100%-5.5rem)] max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(360px,46%)] lg:overflow-hidden">
        <section className="min-h-0 overflow-y-auto pr-1 lg:max-h-[calc(100vh-6rem)]">
          <p className="text-xs tracking-[0.16em] text-[#888] uppercase">1. Colors and options</p>
          <h2 className="mt-1 text-lg font-semibold">Fabric types and colors</h2>
          <p className="mt-2 text-sm text-[#555]">Change options here — the preview stays visible on the right.</p>
          <div className="mt-5">
            <OrderParamsForm
              order={state.order}
              cartText={state.cartText}
              onCartText={state.setCartText}
              shown={state.shown}
              spokes={state.spokes}
              showStripe={state.showStripe}
            />
          </div>
        </section>

        <aside className="min-h-0 lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-6rem)]">
          <div className="flex h-full min-h-[480px] flex-col rounded border border-[#e4e0d8] bg-[#faf8f5] p-3 lg:h-[calc(100vh-6rem)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Preview</h2>
              <FullscreenButton onClick={() => setFullscreen(true)} />
            </div>
            <ProductStage
              available={state.available}
              shown={state.shown}
              onShow={state.setShown}
              spokes={state.spokes}
              audi={state.audi}
              className="mt-3 min-h-0 flex-1"
            />
            <div className="mt-3 shrink-0">
              <MaterialStrip order={state.order} showStripe={state.showStripe} />
            </div>
            <p className="mt-2 shrink-0 text-[11px] text-[#777]">Drag to turn the model. Params and preview stay on screen together.</p>
          </div>
        </aside>
      </div>

      {fullscreen && (
        <Suspense fallback={null}>
          <FullscreenPreview
            open={fullscreen}
            onClose={() => setFullscreen(false)}
            order={state.order}
            cartText={state.cartText}
            onCartText={state.setCartText}
            available={state.available}
            shown={state.shown}
            onShow={state.setShown}
            spokes={state.spokes}
            audi={state.audi}
            showStripe={state.showStripe}
          />
        </Suspense>
      )}
    </div>
  );
}
