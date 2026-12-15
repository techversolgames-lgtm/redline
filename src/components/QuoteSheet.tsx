import { useEffect, useState } from "react";
import { findModel, loadCatalog, type CatalogFile } from "../config/catalog";
import { LEATHER_MATERIALS, THREAD_MATERIALS, materialById } from "../config/materials";
import { buildOrderQuote } from "../config/orderQuote";
import { buildQuote, money } from "../config/pricing";
import { choiceFor, slotAvailable, slotLabel } from "../config/colors";
import { KNOBS, STYLES } from "../config/product";
import { useConfigurator } from "../features/configurator/store";
import { useOrder } from "../features/order/store";
import { useStudio } from "../features/studio/store";
import type { ColorSlot } from "../features/configurator/types";

const SUMMARY_SLOTS: ColorSlot[] = ["primary", "secondary", "accent", "thread", "threadAccent"];

export function QuoteSheet() {
  const configuration = useConfigurator((state) => state.configuration);
  const gear = useConfigurator((state) => state.gear);
  const lead = useStudio((state) => state.lead);
  const quoteSent = useStudio((state) => state.quoteSent);
  const closeQuote = useStudio((state) => state.closeQuote);
  const sendQuote = useStudio((state) => state.sendQuote);
  const order = useOrder();
  const [catalog, setCatalog] = useState<CatalogFile>({ makes: [], models: [] });
  useEffect(() => {
    loadCatalog().then(setCatalog).catch(() => setCatalog({ makes: [], models: [] }));
  }, []);
  const model = findModel(catalog, order.make, order.model);
  const selected = model?.products.filter((product) => order.qty[product.sku] > 0) ?? [];
  const orderQuote = selected.length ? buildOrderQuote(order, model?.products ?? []) : null;
  const quote = orderQuote ?? buildQuote(configuration);
  const leather = materialById(LEATHER_MATERIALS, order.leather);
  const thread = materialById(THREAD_MATERIALS, order.thread);
  const style = STYLES.find((item) => item.id === configuration.style) ?? STYLES[0];
  const knob = KNOBS.find((item) => item.id === configuration.knob) ?? KNOBS[0];
  const colours = SUMMARY_SLOTS.filter((slot) => slotAvailable(configuration, slot)).map(
    (slot) => `${slotLabel(configuration, slot)} ${choiceFor(configuration, slot).label}`,
  );

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#14120f]/55 p-4 backdrop-blur-sm sm:items-center">
      <article className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-[#f7f4ef] p-6 text-[#14120f] shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.28em] uppercase text-stone-500">Sample quote</p>
            <h2 className="mt-2 font-serif text-4xl leading-none">{lead?.quoteId ?? "Quote"}</h2>
          </div>
          <button type="button" onClick={closeQuote} className="rounded-full px-3 py-1 text-sm text-stone-600 hover:bg-white">
            Close
          </button>
        </div>

        <p className="mt-4 text-sm text-stone-600">
          Prepared for {lead?.name ?? "you"}
          {lead?.email ? ` · ${lead.email}` : ""}
          {lead?.phone ? ` · ${lead.phone}` : ""}
        </p>

        <dl className="mt-6 space-y-2 text-sm">
          {orderQuote && (
            <>
              <div className="flex justify-between gap-4">
                <dt className="text-stone-500">Vehicle</dt>
                <dd className="text-right">{model ? `${order.make} ${model.label}` : "Not chosen"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-stone-500">Leather</dt>
                <dd className="text-right">
                  {leather ? `${leather.group} ${leather.label}` : order.leather}
                  {order.secondary !== "None" ? ` / ${order.secondary}` : ""}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-stone-500">Stitch</dt>
                <dd>{thread?.label ?? order.thread}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-stone-500">Wheel side</dt>
                <dd>{order.drive === "RHD" ? "Right" : "Left"}</dd>
              </div>
            </>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-stone-500">Piece</dt>
            <dd>{configuration.product === "brake" ? "Handbrake" : "Shift boot"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-stone-500">Style</dt>
            <dd>{style.label}</dd>
          </div>
          {configuration.product === "shift" && (
            <>
              <div className="flex justify-between gap-4">
                <dt className="text-stone-500">Knob</dt>
                <dd>{knob.label}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-stone-500">Shown in gear</dt>
                <dd>{gear}</dd>
              </div>
            </>
          )}
          {colours.map((line) => (
            <div key={line} className="flex justify-between gap-4">
              <dt className="text-stone-500">Colour</dt>
              <dd className="text-right">{line}</dd>
            </div>
          ))}
        </dl>

        <ul className="mt-6 divide-y divide-stone-300 border-y border-stone-300">
          {quote.lines.map((line) => (
            <li key={line.label} className="flex items-start justify-between gap-4 py-3 text-sm">
              <span>
                <span className="block font-medium">{line.label}</span>
                <span className="text-stone-500">{line.detail}</span>
              </span>
              <span>{money(line.amount)}</span>
            </li>
          ))}
        </ul>

        <p className="mt-4 flex items-baseline justify-between">
          <span className="text-sm tracking-[0.16em] uppercase text-stone-500">Total</span>
          <span className="font-serif text-4xl">{money(quote.total)}</span>
        </p>
        <p className="mt-3 text-xs leading-5 text-stone-500">
          {orderQuote
            ? "Priced with the same material, style, shipping and tax rules as the Redline order form. This does not take payment."
            : "Sample pricing for this demo. It is not a confirmed order."}
          {order.comment ? ` Comment: ${order.comment}` : ""}
        </p>

        {quoteSent ? (
          <p className="mt-5 rounded-2xl bg-[#14120f] px-4 py-3 text-sm text-[#f4efe4]">
            {lead?.quoteId} is held for {lead?.name}. A copy would go to {lead?.email}.
          </p>
        ) : (
          <button type="button" onClick={sendQuote} className="mt-5 w-full rounded-full bg-[#14120f] px-4 py-3 text-sm font-medium text-[#f4efe4]">
            Request this quote
          </button>
        )}
      </article>
    </div>
  );
}
