import { useEffect, useMemo, useState, type ReactNode } from "react";
import { findModel, loadCatalog, type CatalogFile, type CatalogProduct } from "../config/catalog";
import { LEATHER_MATERIALS, THREAD_MATERIALS, materialById } from "../config/materials";
import { buildOrderQuote } from "../config/orderQuote";
import { scenePatch } from "../config/orderScene";
import { money } from "../config/pricing";
import { useConfigurator } from "../features/configurator/store";
import { useOrder, type Finishing, type OrderState } from "../features/order/store";
import { useStudio } from "../features/studio/store";
import type { ColorChoice, ColorSlot } from "../features/configurator/types";

const SELECT = "w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-[#14120f]";

const SHIFT_SIZES = [
  ["0", "Same as stock boot"],
  ["-1", '1" shorter (+$9)'],
  ["-1.2", '1.2" shorter (+$9)'],
  ["-1.5", '1.5" shorter (+$9)'],
  ["-1.8", '1.8" shorter (+$9)'],
  ["-2", '2" shorter (+$9)'],
  ["-2.2", '2.2" shorter (+$9)'],
  ["-2.5", '2.5" shorter (+$9)'],
  ["-3", '3" shorter (+$9)'],
  ["-3.5", '3.5" shorter (+$9)'],
  ["-4", '4" shorter (+$9)'],
  ["+1", '1" longer (+$9)'],
  ["+1.2", '1.2" longer (+$9)'],
  ["+1.5", '1.5" longer (+$9)'],
  ["+1.8", '1.8" longer (+$9)'],
  ["other", "Other, write a comment (+$9)"],
] as const;

const CUSTOM_STYLES = [
  ["0", "Please choose"],
  ["M-STITCH 1", "M-stitching version 1 (+15%)"],
  ["M-STITCH 2", "M-stitching version 2 (+15%)"],
  ["M-STITCH 3", "M-stitching version 3 (+15%)"],
  ["M-STITCH 4", "M-stitching version 4 (+15%)"],
  ["M-STITCH 5", "M-stitching version 5 (+30%)"],
  ["ALPINA", "Alpina stitching (+$9)"],
  ["DIAMOND STITCHING", "Diamond stitching (+25%)"],
  ["BASEBALL", "Baseball stitching (+50%)"],
  ["NISMO STRIPES", "NISMO stripes (+30%)"],
  ["TRD STRIPES 1", "TRD stripes version 1 (+30%)"],
  ["TRD STRIPES 2", "TRD stripes version 2 (+30%)"],
  ["GERMANFLAG", "German stripes (+30%)"],
  ["ITALIANFLAG", "Italian stripes (+30%)"],
  ["R-W-B-STRIPES", "Red-white-blue stripes (+30%)"],
] as const;

const FINISHING: [Finishing, string][] = [
  ["none", "Basic setup"],
  ["QUADRUPLE", "Quadruple thread, +$9"],
  ["STRIPES", "Stripes, +15%"],
  ["RACING", "Double racing stripes, +30%"],
  ["PIPING", "Piping, +20%"],
  ["CUSTOM", "Special style"],
];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] tracking-[0.16em] text-stone-400 uppercase">{label}</span>
      {children}
    </label>
  );
}

function groupsOf(choices: ColorChoice[]) {
  const groups: { name: string; items: ColorChoice[] }[] = [];
  for (const choice of choices) {
    const name = choice.group ?? "Colours";
    const last = groups.at(-1);
    if (last?.name === name) last.items.push(choice);
    else groups.push({ name, items: [choice] });
  }
  return groups;
}

function SwatchChart({
  title,
  choices,
  selected,
  slot,
  onSelect,
  onClose,
}: {
  title: string;
  choices: ColorChoice[];
  selected: string;
  slot: ColorSlot;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const showPreview = useConfigurator((state) => state.showPreview);
  const hidePreview = useConfigurator((state) => state.hidePreview);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#14120f]/55 p-4 sm:items-center" onClick={onClose}>
      <div
        className="max-h-[86vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-[#f7f4ef] p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-serif text-3xl text-[#14120f]">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-sm text-stone-600 hover:bg-white">
            Close
          </button>
        </div>
        {groupsOf(choices).map((group) => (
          <section key={group.name} className="mt-5">
            <p className="text-[11px] tracking-[0.18em] text-stone-400 uppercase">{group.name}</p>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {group.items.map((choice) => {
                const active = choice.id === selected;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onMouseEnter={() => showPreview(slot, choice.id)}
                    onMouseLeave={hidePreview}
                    onClick={() => {
                      hidePreview();
                      onSelect(choice.id);
                      onClose();
                    }}
                    className={`rounded-xl bg-white p-1 text-center ${active ? "ring-2 ring-[#14120f]" : "ring-1 ring-stone-200"}`}
                  >
                    <img src={choice.texture} alt="" className="h-10 w-full rounded-lg object-cover" />
                    <span className="mt-1 block text-[11px] leading-tight text-stone-700">{choice.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function MaterialSelect({
  label,
  value,
  choices,
  allowNone,
  slot,
  onChange,
}: {
  label: string;
  value: string;
  choices: ColorChoice[];
  allowNone?: boolean;
  slot: ColorSlot;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = materialById(choices, value);
  return (
    <Field label={label}>
      <div className="flex gap-2">
        <span className="h-11 w-14 shrink-0 overflow-hidden rounded-xl ring-1 ring-black/10">
          {current?.texture ? <img src={current.texture} alt="" className="h-full w-full object-cover" /> : <span className="block h-full w-full bg-stone-200" />}
        </span>
        <select className={SELECT} value={value} onChange={(event) => onChange(event.target.value)}>
          {allowNone && <option value="None">Same as primary</option>}
          {groupsOf(choices).map((group) => (
            <optgroup key={group.name} label={group.name}>
              {group.items.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <button type="button" onClick={() => setOpen(true)} className="mt-1 text-xs text-[#8a1f1f] underline-offset-2 hover:underline">
        Choose visually from the chart
      </button>
      {open && (
        <SwatchChart title={label} choices={choices} selected={value} slot={slot} onSelect={onChange} onClose={() => setOpen(false)} />
      )}
    </Field>
  );
}

function chosenProducts(catalog: CatalogFile, order: OrderState) {
  return findModel(catalog, order.make, order.model)?.products.filter((product) => order.qty[product.sku] > 0) ?? [];
}

function has(products: CatalogProduct[], pattern: RegExp) {
  return products.some((product) => pattern.test(`${product.name} ${product.sku}`));
}

export function OrderPanel() {
  const order = useOrder();
  const patch = useConfigurator((state) => state.patch);
  const setView = useStudio((state) => state.setView);
  const openQuote = useStudio((state) => state.openQuote);
  const [catalog, setCatalog] = useState<CatalogFile>({ makes: [], models: [] });
  const [chart, setChart] = useState<"thread" | null>(null);
  const [modelQuery, setModelQuery] = useState("");

  useEffect(() => {
    let stop = false;
    const pull = () => {
      loadCatalog()
        .then((next) => {
          if (stop) return;
          setCatalog(next);
          if (next.makes.length === 0) window.setTimeout(pull, 2500);
        })
        .catch(() => {
          if (!stop) window.setTimeout(pull, 2500);
        });
    };
    pull();
    return () => {
      stop = true;
    };
  }, []);

  const model = findModel(catalog, order.make, order.model);
  const selected = useMemo(() => chosenProducts(catalog, order), [catalog, order]);
  const makeModels = catalog.makes.find((item) => item.id === order.make)?.models ?? [];
  const modelSource = makeModels.length ? makeModels : catalog.models;
  const needle = modelQuery.trim().toLowerCase();
  const modelOptions = modelSource.filter((item) => !needle || `${item.label} ${item.id}`.toLowerCase().includes(needle));
  const quote = buildOrderQuote(order, model?.products ?? []);
  const boot = has(selected, /boot/i);
  const armrest = has(selected, /armrest/i);
  const wheel = has(selected, /wheel/i);

  useEffect(() => {
    patch(scenePatch(order, selected));
  }, [order, patch, selected]);

  const leather = materialById(LEATHER_MATERIALS, order.leather);
  const secondary = materialById(LEATHER_MATERIALS, order.secondary === "None" ? order.leather : order.secondary);
  const thread = materialById(THREAD_MATERIALS, order.thread);
  const accentId = order.finishing === "RACING" ? order.racing : order.finishing === "PIPING" ? order.piping : order.stripe;
  const accent = materialById(LEATHER_MATERIALS, accentId);

  return (
    <aside className="flex h-full flex-col bg-[#f7f4ef]">
      <div className="border-b border-stone-200 px-5 py-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] tracking-[0.28em] uppercase">
              <span className="text-[#cc1a1a]">Redline</span>Goods
            </p>
            <h1 className="mt-2 font-serif text-3xl leading-none text-[#14120f]">Order</h1>
          </div>
          <p className="font-serif text-2xl leading-none text-[#cc1a1a]">{selected.length ? money(quote.total) : "—"}</p>
        </div>
        <button type="button" onClick={() => setView("studio")} className="mt-3 text-xs text-stone-500 underline-offset-2 hover:underline">
          Open the studio instead
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        <Field label="Make">
          <select className={SELECT} value={order.make} onChange={(event) => order.setMake(event.target.value)}>
            <option value="">{catalog.makes.length ? "Choose a make" : "Loading vehicles…"}</option>
            {catalog.makes.map((make) => (
              <option key={make.id} value={make.id}>
                {make.id}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Model">
          <input
            className={`${SELECT} mb-2`}
            value={modelQuery}
            onChange={(event) => setModelQuery(event.target.value)}
            placeholder={makeModels.length ? "Filter this make" : "Type a model, for example 3-series or Mustang"}
          />
          <select className={SELECT} value={order.model} onChange={(event) => order.setModel(event.target.value)}>
            <option value="">Choose a model</option>
            {model && !modelOptions.some((item) => item.id === model.id) && <option value={model.id}>{model.label}</option>}
            {modelOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          {!makeModels.length && order.make && (
            <p className="mt-1 text-xs text-stone-500">Showing every saved model. BMW is filtered to that make. The other make lists did not answer when this copy was saved.</p>
          )}
        </Field>

        {model && (
          <div>
            <p className="text-[11px] tracking-[0.16em] text-stone-400 uppercase">Products</p>
            <div className="mt-2 space-y-2">
              {model.products.length === 0 && (
                <p className="text-sm text-stone-500">
                  This model's product prices are not in the local copy. BMW 3-series 1999-05 has the full list. Colours still update the boot.
                </p>
              )}
              {model.products.map((product) => {
                const added = order.qty[product.sku] > 0;
                return (
                  <button
                    key={product.sku}
                    type="button"
                    onClick={() => order.setQty(product.sku, added ? 0 : 1)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm ${
                      added ? "border-[#14120f] bg-[#14120f] text-[#f4efe4]" : "border-stone-200 bg-white"
                    }`}
                  >
                    <span>{product.name}</span>
                    <span className="shrink-0">{added ? "Added" : money(product.price)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <p className="text-[11px] tracking-[0.16em] text-stone-400 uppercase">Colour preview</p>
          <div className="mt-2 flex h-16 overflow-hidden rounded-xl ring-1 ring-black/10">
            <div className="flex-1 bg-cover" style={{ backgroundImage: leather ? `url(${leather.texture})` : undefined }} />
            {(order.finishing === "STRIPES" || order.finishing === "RACING" || order.finishing === "PIPING") && accent && (
              <div className="w-4 bg-cover" style={{ backgroundImage: `url(${accent.stripe ?? accent.texture})` }} />
            )}
            {order.finishing === "RACING" && leather && (
              <div className="w-4 bg-cover" style={{ backgroundImage: `url(${leather.stripe ?? leather.texture})` }} />
            )}
            {order.finishing === "RACING" && accent && (
              <div className="w-4 bg-cover" style={{ backgroundImage: `url(${accent.stripe ?? accent.texture})` }} />
            )}
            <div className="flex-1 bg-cover" style={{ backgroundImage: secondary ? `url(${secondary.texture})` : undefined }} />
          </div>
          {thread?.texture && order.finishing !== "PIPING" && (
            <img src={thread.texture} alt="" className="mt-2 h-8 w-full rounded-lg object-cover ring-1 ring-black/10" />
          )}
          <p className="mt-2 text-xs leading-5 text-stone-500">
            The boot on the left uses these hides. It is a pattern preview, not the exact panel shape of every car.
          </p>
        </div>

        <MaterialSelect label="Primary colour" value={order.leather} choices={LEATHER_MATERIALS} slot="primary" onChange={(leatherId) => order.set({ leather: leatherId })} />
        <MaterialSelect
          label="Secondary colour"
          value={order.secondary}
          choices={LEATHER_MATERIALS}
          allowNone
          slot="secondary"
          onChange={(secondaryId) => order.set({ secondary: secondaryId })}
        />

        <Field label="Stitching">
          <div className="flex gap-2">
            <span className="h-11 w-14 shrink-0 overflow-hidden rounded-xl ring-1 ring-black/10">
              {thread?.texture ? <img src={thread.texture} alt="" className="h-full w-full object-cover" /> : <span className="block h-full w-full bg-stone-200" />}
            </span>
            <select className={SELECT} value={order.thread} onChange={(event) => order.set({ thread: event.target.value })}>
              <option value="Matching">Matching underlying colour</option>
              <option value="Contrasting">Opposite colours</option>
              {THREAD_MATERIALS.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.label}
                </option>
              ))}
              <option value="Other">Other (+$19)</option>
            </select>
          </div>
          <button type="button" onClick={() => setChart("thread")} className="mt-1 text-xs text-[#8a1f1f] underline-offset-2 hover:underline">
            Choose visually from the chart
          </button>
        </Field>

        <Field label="Shift boot layout">
          <select
            className={SELECT}
            value={order.layout}
            onChange={(event) => {
              const layout = event.target.value as OrderState["layout"];
              if (layout === "4-PANEL" && order.finishing === "RACING") {
                order.set({ layout, finishing: "STRIPES" });
                return;
              }
              order.set({ layout });
            }}
          >
            <option value="none">Default, like the factory boot</option>
            <option value="4-PANEL">4-panel (X seams) (+$9)</option>
            <option value="AXIS">2-panel left / right, front-to-back (+$9)</option>
          </select>
        </Field>

        <fieldset>
          <legend className="text-[11px] tracking-[0.16em] text-stone-400 uppercase">Style</legend>
          <div className="mt-2 space-y-2">
            {FINISHING.map(([id, label]) => (
              <label key={id} className="flex items-start gap-2 text-sm text-[#14120f]">
                <input type="radio" name="finishing" className="mt-1" checked={order.finishing === id} onChange={() => order.set({ finishing: id })} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        {order.finishing === "QUADRUPLE" && (
          <Field label="Outside threads">
            <select className={SELECT} value={order.quad} onChange={(event) => order.set({ quad: event.target.value })}>
              <option value="Matching">Matching underlying colour</option>
              <option value="Contrasting">Opposite colours</option>
              {THREAD_MATERIALS.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.label}
                </option>
              ))}
            </select>
          </Field>
        )}
        {order.finishing === "STRIPES" && (
          <MaterialSelect label="Stripe colour" value={order.stripe} choices={LEATHER_MATERIALS} slot="accent" onChange={(stripe) => order.set({ stripe })} />
        )}
        {order.finishing === "RACING" && (
          <MaterialSelect label="Racing stripe colour" value={order.racing} choices={LEATHER_MATERIALS} slot="accent" onChange={(racing) => order.set({ racing })} />
        )}
        {order.finishing === "PIPING" && (
          <MaterialSelect label="Piping colour" value={order.piping} choices={LEATHER_MATERIALS} slot="accent" onChange={(piping) => order.set({ piping })} />
        )}
        {order.finishing === "CUSTOM" && (
          <Field label="Special style">
            <select className={SELECT} value={order.custom} onChange={(event) => order.set({ custom: event.target.value })}>
              {CUSTOM_STYLES.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field label="Steering wheel is on">
          <select className={SELECT} value={order.drive} onChange={(event) => order.set({ drive: event.target.value as OrderState["drive"] })}>
            <option value="LHD">The left</option>
            <option value="RHD">The right</option>
          </select>
        </Field>

        {boot && (
          <Field label="Shift boot size">
            <select className={SELECT} value={order.shiftmod} onChange={(event) => order.set({ shiftmod: event.target.value })}>
              {SHIFT_SIZES.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        )}

        {armrest && (
          <>
            <Field label="Extra padded armrest">
              <select className={SELECT} value={order.padding} onChange={(event) => order.set({ padding: event.target.value })}>
                <option value="No">No thanks</option>
                <option value="6/8">Yes, 6/8 in (+$19)</option>
                <option value="1+1/8">Yes, 1 1/8 in (+$29)</option>
              </select>
            </Field>
            <Field label="Pleats">
              <select className={SELECT} value={order.pleats} onChange={(event) => order.set({ pleats: event.target.value })}>
                <option value="No">No thanks</option>
                <option value="PARALLEL">Parallel (+$19)</option>
                <option value="DIAMOND">Diamond (+$29)</option>
              </select>
            </Field>
          </>
        )}

        {wheel && (
          <>
            <Field label="Wheel cover add-ons">
              <select className={SELECT} value={order.wheelpadding} onChange={(event) => order.set({ wheelpadding: event.target.value })}>
                <option value="No">None</option>
                <option value="PADDING">Padding (+$49)</option>
                <option value="THUMBGRIPS">Thumb grips (+$49)</option>
                <option value="P+T">Both (+$99)</option>
              </select>
            </Field>
            <Field label="Factory wheel">
              <select className={SELECT} value={order.wheeltype} onChange={(event) => order.set({ wheeltype: event.target.value })}>
                <option value="WHEEL-IS-LEATHER">Has or had leather. Not heated</option>
                <option value="WHEEL-IS-LEATHER *HEATED*">Has or had leather. Heated</option>
                <option value="WHEEL-IS-PLASTIC">Plastic or rubber</option>
              </select>
            </Field>
            <Field label="Wheel cover installation">
              <select className={SELECT} value={order.wheelinstall} onChange={(event) => order.set({ wheelinstall: event.target.value })}>
                <option value="No">No thanks</option>
                <option value="Yes">Yes, $189, or $239 with padding or grips</option>
              </select>
            </Field>
          </>
        )}

        <fieldset>
          <legend className="text-[11px] tracking-[0.16em] text-stone-400 uppercase">Shipping</legend>
          <div className="mt-2 space-y-2 text-sm">
            <label className="flex gap-2">
              <input type="radio" name="shipping" checked={order.shipping === "DEFAULT"} onChange={() => order.set({ shipping: "DEFAULT" })} />
              Priority mail, free, 4–5 weeks
            </label>
            <label className="flex gap-2">
              <input type="radio" name="shipping" checked={order.shipping === "FEDEX"} onChange={() => order.set({ shipping: "FEDEX" })} />
              FedEx, $14.95, 4–5 working days
            </label>
          </div>
        </fieldset>
        {order.shipping === "FEDEX" && (
          <Field label="Phone">
            <input className={SELECT} value={order.phone} onChange={(event) => order.set({ phone: event.target.value })} placeholder="For the courier" />
          </Field>
        )}

        <details className="rounded-xl bg-white px-3 py-2">
          <summary className="cursor-pointer text-sm text-stone-700">Add-ons and comments</summary>
          <div className="mt-3 space-y-3">
            <Field label="Embroidery">
              <select className={SELECT} value={order.embroidery} onChange={(event) => order.set({ embroidery: event.target.value })}>
                <option value="No">No thanks</option>
                <option value="OTHER">Custom, described in comments</option>
              </select>
            </Field>
            {order.embroidery !== "No" && (
              <Field label="Embroidery quantity">
                <select className={SELECT} value={order.embroideryQty} onChange={(event) => order.set({ embroideryQty: event.target.value })}>
                  <option value="1">On 1 item (+$24)</option>
                  <option value="2">On 2 items (+$39)</option>
                  <option value="3">On 3 items (+$59)</option>
                  <option value="4">On 4 items (+$79)</option>
                  <option value="5">More, flat rate (+$99)</option>
                </select>
              </Field>
            )}
            <Field label="Headrest accents">
              <select className={SELECT} value={order.accents} onChange={(event) => order.set({ accents: event.target.value })}>
                <option value="0">No thanks</option>
                <option value="2">Two (+$29 each)</option>
                <option value="4">Four (+$27 each)</option>
              </select>
            </Field>
            <Field label="Seatbelt pads">
              <select className={SELECT} value={order.seatbeltpads} onChange={(event) => order.set({ seatbeltpads: event.target.value })}>
                <option value="0">No thanks</option>
                <option value="2">Two (+$19 each)</option>
                <option value="4">Four (+$17 each)</option>
              </select>
            </Field>
            <Field label="Lumbar pads">
              <select className={SELECT} value={order.lumbarpads} onChange={(event) => order.set({ lumbarpads: event.target.value })}>
                <option value="0">No thanks</option>
                <option value="1">One (+$89)</option>
                <option value="2">Two (+$79 each)</option>
              </select>
            </Field>
            <Field label="Comments">
              <textarea className={`${SELECT} min-h-24`} value={order.comment} onChange={(event) => order.set({ comment: event.target.value })} />
            </Field>
          </div>
        </details>

        <div className="rounded-2xl bg-[#14120f] px-4 py-4 text-[#f4efe4]">
          {quote.lines.length === 0 ? (
            <p className="text-sm text-[#d7d0c4]">Add a product to price the order. Colours still update the boot.</p>
          ) : (
            <ul className="space-y-1 text-xs text-[#d7d0c4]">
              {quote.lines.map((line) => (
                <li key={`${line.label}-${line.detail}`} className="flex justify-between gap-3">
                  <span>{line.label}</span>
                  <span>{money(line.amount)}</span>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            disabled={quote.lines.length === 0}
            onClick={openQuote}
            className="mt-4 w-full rounded-full bg-[#f4efe4] px-3 py-2 text-sm font-medium text-[#14120f] disabled:opacity-40"
          >
            Review quote
          </button>
        </div>
      </div>

      {chart === "thread" && (
        <SwatchChart
          title="Stitching"
          choices={THREAD_MATERIALS}
          selected={THREAD_MATERIALS.some((item) => item.id === order.thread) ? order.thread : THREAD_MATERIALS[0].id}
          slot="thread"
          onSelect={(threadId) => order.set({ thread: threadId })}
          onClose={() => setChart(null)}
        />
      )}
    </aside>
  );
}
