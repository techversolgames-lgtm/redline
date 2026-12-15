import { LEATHER_MATERIALS, THREAD_MATERIALS, materialById } from "../../config/materials";
import type { OrderState } from "../../features/order/store";
import type { CartPreviewProduct, RenderedProduct } from "../../preview/cartProducts";
import { ProductViewer } from "../ProductViewer";
import { WheelViewer } from "../WheelViewer";

function Swatch({ src, className }: { src?: string; className: string }) {
  if (!src) return <span className={className} />;
  return <span className={`${className} bg-cover bg-center`} style={{ backgroundImage: `url(${src})` }} />;
}

function AwaitingModel({ name }: { name: string }) {
  return (
    <div className="grid h-full place-items-center px-10 text-center">
      <div>
        <p className="text-sm font-semibold">{name}</p>
        <p className="mt-2 text-sm text-[#666]">The dropdown colours are ready. This product still needs its 3D model.</p>
      </div>
    </div>
  );
}

export function ProductButtons({
  available,
  shown,
  onShow,
  className = "",
}: {
  available: CartPreviewProduct[];
  shown: RenderedProduct;
  onShow: (id: RenderedProduct) => void;
  className?: string;
}) {
  if (!available.length) return null;
  return (
    <div className={`flex flex-wrap gap-1 ${className}`}>
      {available.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onShow(item.id)}
          className={`rounded-full px-2.5 py-1.5 text-left text-xs shadow ${
            shown === item.id ? "bg-[#14120f] text-white" : "bg-white/95 text-[#222]"
          }`}
        >
          {item.spokes ? `${item.spokes}-spoke wheel` : item.label}
        </button>
      ))}
    </div>
  );
}

export function MaterialStrip({
  order,
  showStripe,
}: {
  order: Pick<OrderState, "leather" | "secondary" | "thread" | "finishing" | "racing" | "piping" | "stripe">;
  showStripe: boolean;
}) {
  const leather = materialById(LEATHER_MATERIALS, order.leather);
  const secondaryId = order.secondary === "None" ? order.leather : order.secondary;
  const secondary = materialById(LEATHER_MATERIALS, secondaryId);
  const thread = materialById(THREAD_MATERIALS, order.thread);
  const accentId = order.finishing === "RACING" ? order.racing : order.finishing === "PIPING" ? order.piping : order.stripe;
  const accent = materialById(LEATHER_MATERIALS, accentId);

  return (
    <div>
      <div className="flex h-14 overflow-hidden rounded ring-1 ring-black/10">
        <Swatch src={leather?.texture} className="relative flex-1" />
        {showStripe && <Swatch src={accent?.stripe ?? accent?.texture} className="w-3" />}
        {order.finishing === "RACING" && (
          <>
            <Swatch src={leather?.stripe ?? leather?.texture} className="w-3" />
            <Swatch src={accent?.stripe ?? accent?.texture} className="w-3" />
          </>
        )}
        <Swatch src={secondary?.texture} className="flex-1" />
      </div>
      {order.finishing !== "PIPING" && thread?.texture && (
        <img src={thread.texture} alt="" className="mt-2 h-7 w-full rounded object-cover ring-1 ring-black/10" />
      )}
    </div>
  );
}

export function ProductStage({
  available,
  shown,
  onShow,
  spokes,
  audi,
  className = "h-[520px]",
  overlayClassName = "absolute top-3 left-3 right-3 z-10",
}: {
  available: CartPreviewProduct[];
  shown: RenderedProduct;
  onShow: (id: RenderedProduct) => void;
  spokes?: 3 | 4;
  audi: boolean;
  className?: string;
  overlayClassName?: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded bg-[#eceae6] ${className}`}>
      <ProductButtons available={available} shown={shown} onShow={onShow} className={overlayClassName} />
      {available.length === 0 && (
        <p className="grid h-full place-items-center px-8 text-center text-sm text-[#666]">
          The cart text does not name a shift boot, steering wheel, armrest, or handbrake.
        </p>
      )}
      {(shown === "shift-boot" || shown === "handbrake") && available.some((item) => item.id === shown) && <ProductViewer plain />}
      {spokes && <WheelViewer spokes={spokes} audi={audi} />}
      {shown === "armrest" && available.some((item) => item.id === shown) && <AwaitingModel name="Armrest" />}
    </div>
  );
}
