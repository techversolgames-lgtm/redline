import { bootSpecialStyles } from "../../config/bootFinishes";
import { LEATHER_MATERIALS, THREAD_MATERIALS, materialById } from "../../config/materials";
import { axisFinishBlocked } from "../../config/orderScene";
import type { Finishing, OrderState } from "../../features/order/store";
import type { RenderedProduct } from "../../preview/cartProducts";

export const SELECT = "mt-1 w-full rounded border border-[#cfc8be] bg-white px-2 py-1.5 text-sm";

const FINISHING: [Finishing, string][] = [
  ["none", "Basic setup as chosen above"],
  ["QUADRUPLE", "Quadruple thread"],
  ["STRIPES", "Stripes"],
  ["RACING", "Double racing stripes"],
  ["PIPING", "Piping"],
  ["CUSTOM", "Special styles"],
];

export function leatherName(id: string) {
  const material = materialById(LEATHER_MATERIALS, id);
  return material ? `${material.group}: ${material.label}` : id;
}

export function ColorSelect({
  label,
  value,
  onChange,
  className = SELECT,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <label className="block text-sm">
      {label}
      <select className={className} value={value} onChange={(event) => onChange(event.target.value)}>
        {LEATHER_MATERIALS.map((item) => (
          <option key={item.id} value={item.id}>
            {leatherName(item.id)}
          </option>
        ))}
      </select>
    </label>
  );
}

type OrderActions = Pick<
  OrderState,
  "set" | "leather" | "secondary" | "thread" | "layout" | "finishing" | "quad" | "stripe" | "racing" | "piping" | "custom" | "pleats" | "wheelpadding" | "wheeltype"
>;

export function OrderParamsForm({
  order,
  cartText,
  onCartText,
  shown,
  spokes,
  showStripe,
  compact = false,
  namePrefix = "",
}: {
  order: OrderActions;
  cartText: string;
  onCartText: (value: string) => void;
  shown: RenderedProduct;
  spokes?: 3 | 4;
  showStripe: boolean;
  compact?: boolean;
  namePrefix?: string;
}) {
  const gap = compact ? "space-y-2.5" : "space-y-4";
  const select = compact ? `${SELECT} py-1 text-xs` : SELECT;
  const radioName = `${namePrefix}Finishing`;

  return (
    <div className={gap}>
      <label className="block text-sm">
        Items in cart
        <textarea
          className={`${select} min-h-16 font-mono text-xs`}
          value={cartText}
          onChange={(event) => onCartText(event.target.value)}
        />
      </label>

      <label className="block text-sm">
        Primary color
        <select name="leather" className={select} value={order.leather} onChange={(event) => order.set({ leather: event.target.value })}>
          {LEATHER_MATERIALS.map((item) => (
            <option key={item.id} value={item.id}>
              {leatherName(item.id)}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm">
        Secondary color
        <select name="twotone" className={select} value={order.secondary} onChange={(event) => order.set({ secondary: event.target.value })}>
          <option value="None">Same as primary</option>
          {LEATHER_MATERIALS.map((item) => (
            <option key={item.id} value={item.id}>
              {leatherName(item.id)}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm">
        Stitching
        <select name="thread" className={select} value={order.thread} onChange={(event) => order.set({ thread: event.target.value })}>
          <option value="Matching">Matching underlying color</option>
          <option value="Contrasting">Opposite colors</option>
          {THREAD_MATERIALS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
          <option value="Other">Other</option>
        </select>
      </label>

      {shown === "shift-boot" && (
        <label className="block text-sm">
          Shift boot layout
          <select
            name="layout"
            className={select}
            value={order.layout}
            onChange={(event) => {
              const layout = event.target.value as OrderState["layout"];
              // Racing stripes are front-to-back only.
              if (layout === "4-PANEL" && order.finishing === "RACING") {
                order.set({ layout, finishing: "none" });
                return;
              }
              // 2-panel shell has no matching stripe/thread finish meshes yet.
              if (layout === "AXIS" && axisFinishBlocked(order.finishing)) {
                order.set({ layout, finishing: "none" });
                return;
              }
              order.set({ layout });
            }}
          >
            <option value="none">Default (like my factory boot)</option>
            <option value="4-PANEL">4-panel (X seams)</option>
            <option value="AXIS">2-panel (left / right, front-to-back)</option>
          </select>
        </label>
      )}

      <fieldset>
        <legend className="text-sm">Style of your products</legend>
        {order.layout === "AXIS" && shown === "shift-boot" && (
          <p className={`${compact ? "mt-1" : "mt-1.5"} text-xs text-[#666]`}>
            2-panel preview shows left/right leather. Stripes, racing, piping, and quadruple need matching 2-panel models
            next.
          </p>
        )}
        <div className={`${compact ? "mt-1.5" : "mt-2"} space-y-1 text-sm`}>
          {FINISHING.map(([id, label]) => {
            const racingBlocked = id === "RACING" && order.layout === "4-PANEL";
            const axisBlocked = shown === "shift-boot" && order.layout === "AXIS" && axisFinishBlocked(id);
            const blocked = racingBlocked || axisBlocked;
            return (
              <label key={id} className={`flex items-center gap-2 ${blocked ? "opacity-45" : ""}`}>
                <input
                  type="radio"
                  name={radioName}
                  value={id}
                  checked={order.finishing === id}
                  disabled={blocked}
                  onChange={() => order.set({ finishing: id })}
                />
                {label}
                {racingBlocked ? " (2-panel layout only)" : ""}
                {axisBlocked ? " (needs 2-panel model)" : ""}
              </label>
            );
          })}
        </div>
      </fieldset>

      {order.finishing === "QUADRUPLE" && (
        <label className="block text-sm">
          Outside threads
          <select name="FinishingColorQuad" className={select} value={order.quad} onChange={(event) => order.set({ quad: event.target.value })}>
            <option value="Matching">Matching underlying color</option>
            <option value="Contrasting">Opposite colors</option>
            {THREAD_MATERIALS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {order.finishing === "STRIPES" && <ColorSelect label="Stripe color" value={order.stripe} onChange={(stripe) => order.set({ stripe })} className={select} />}
      {order.finishing === "RACING" && (
        <ColorSelect label="Racing stripes color" value={order.racing} onChange={(racing) => order.set({ racing })} className={select} />
      )}
      {order.finishing === "PIPING" && <ColorSelect label="Piping color" value={order.piping} onChange={(piping) => order.set({ piping })} className={select} />}
      {order.finishing === "CUSTOM" && (
        <label className="block text-sm">
          Choose style
          <select name="FinishingColorCustom" className={select} value={order.custom} onChange={(event) => order.set({ custom: event.target.value })}>
            <option value="0">Please choose</option>
            {bootSpecialStyles.map((style) => (
              <option key={style} value={style}>
                {style}
              </option>
            ))}
          </select>
        </label>
      )}

      {spokes && (
        <>
          <label className="block text-sm">
            Steering wheel padding
            <select name="wheelpadding" className={select} value={order.wheelpadding} onChange={(event) => order.set({ wheelpadding: event.target.value })}>
              <option value="No">None</option>
              <option value="PADDING">Padding</option>
              <option value="THUMBGRIPS">Thumb grips</option>
              <option value="P+T">Padding and thumb grips</option>
            </select>
          </label>
          <label className="block text-sm">
            Original wheel
            <select name="wheeltype" className={select} value={order.wheeltype} onChange={(event) => order.set({ wheeltype: event.target.value })}>
              <option value="WHEEL-IS-LEATHER">Leather</option>
              <option value="WHEEL-IS-LEATHER *HEATED*">Heated leather</option>
              <option value="WHEEL-IS-PLASTIC">Plastic or rubber</option>
            </select>
          </label>
        </>
      )}

      {(shown === "shift-boot" || spokes) && !showStripe && (
        <label className="block text-sm">
          Pleats (preview only)
          <select name="pleats" className={select} value={order.pleats} onChange={(event) => order.set({ pleats: event.target.value })}>
            <option value="No">No pleats</option>
            <option value="PARALLEL">Parallel</option>
            <option value="DIAMOND">Diamond</option>
          </select>
        </label>
      )}
    </div>
  );
}
