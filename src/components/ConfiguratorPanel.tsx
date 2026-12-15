import { useEffect, useRef } from "react";
import { buildQuote, money } from "../config/pricing";
import { choiceFor, paletteFor, slotAvailable, slotLabel } from "../config/colors";
import type { ColorChoice } from "../features/configurator/types";
import { KNOBS, STYLES } from "../config/product";
import { useConfigurator } from "../features/configurator/store";
import { useStudio, type PanelTab } from "../features/studio/store";
import type { ColorSlot, StyleId } from "../features/configurator/types";

function SwatchFace({ color, className }: { color: ColorChoice; className: string }) {
  return (
    <span className={`relative block overflow-hidden ring-1 ring-black/10 ${className}`}>
      {color.texture ? (
        <img src={color.texture} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="absolute inset-0" style={{ backgroundColor: color.hex }} />
      )}
      <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(145deg,rgba(255,255,255,0.28),transparent_46%,rgba(0,0,0,0.16))]" />
    </span>
  );
}

function ColorEditor({ slot }: { slot: ColorSlot }) {
  const configuration = useConfigurator((state) => state.configuration);
  const colorTarget = useConfigurator((state) => state.colorTarget);
  const openColor = useConfigurator((state) => state.openColor);
  const setColor = useConfigurator((state) => state.setColor);
  const showPreview = useConfigurator((state) => state.showPreview);
  const hidePreview = useConfigurator((state) => state.hidePreview);
  const panel = useRef<HTMLDivElement>(null);
  const focused = colorTarget === slot;
  const available = slotAvailable(configuration, slot);
  const phase = useStudio((state) => state.phase);
  const step = useStudio((state) => state.step);
  const bootPart = slot === "primary" || slot === "secondary" || slot === "accent" || slot === "thread" || slot === "threadAccent";
  const lockOpen = phase === "tour" && !(step === "leather" && bootPart);
  const lockPaint = phase === "tour" && step !== "color";

  useEffect(() => {
    if (!focused) return;
    panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [focused]);

  if (!available) return null;

  const colors = paletteFor(slot);
  const current = choiceFor(configuration, slot);

  return (
    <div
      ref={panel}
      className={`overflow-hidden rounded-2xl border bg-white shadow-[0_10px_30px_-18px_rgba(20,18,15,0.45)] ${
        focused ? "border-[#14120f]" : "border-stone-200"
      }`}
    >
      <button
        type="button"
        aria-pressed={focused}
        disabled={lockOpen}
        onClick={() => openColor(slot)}
        className="flex w-full items-center gap-4 p-3 text-left disabled:cursor-default"
      >
        <SwatchFace color={current} className="h-14 w-14 shrink-0 rounded-2xl" />
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] tracking-[0.22em] text-stone-400 uppercase">{slotLabel(configuration, slot)}</span>
          <span className="mt-1 block font-serif text-2xl leading-none text-[#14120f]">{current.label}</span>
          {current.group && <span className="mt-1 block text-xs text-stone-500">{current.group}</span>}
        </span>
        <span className="font-mono text-[11px] tracking-wide text-stone-400 uppercase">{current.hex}</span>
      </button>

      {focused && (
        <div className="border-t border-stone-100 px-3 pt-3 pb-3">
          <div className="relative h-20 overflow-hidden rounded-xl ring-1 ring-black/10">
            {current.texture ? (
              <img src={current.texture} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="absolute inset-0" style={{ backgroundColor: current.hex }} />
            )}
            <span className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.22),transparent_42%,rgba(0,0,0,0.2))]" />
            <span className="absolute bottom-2 left-3 font-serif text-lg text-white mix-blend-difference">{current.label}</span>
          </div>

          <p className="mt-4 text-[11px] tracking-[0.22em] text-stone-400 uppercase">Sample book</p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {colors.map((color) => {
              const selected = color.id === current.id;
              return (
                <button
                  key={color.id}
                  type="button"
                  aria-label={color.label}
                  aria-pressed={selected}
                  title={color.label}
                  disabled={lockPaint || selected}
                  onMouseEnter={() => {
                    if (!lockPaint) showPreview(slot, color.id);
                  }}
                  onMouseLeave={hidePreview}
                  onClick={() => {
                    hidePreview();
                    setColor(slot, color.id);
                  }}
                  className={`group flex flex-col items-center gap-1 rounded-xl py-1 ${selected ? "" : "hover:bg-[#f7f4ef]"}`}
                >
                  <SwatchFace
                    color={color}
                    className={`h-9 w-9 rounded-full transition ${selected ? "scale-110 ring-2 ring-[#14120f] ring-offset-2" : ""}`}
                  />
                </button>
              );
            })}
          </div>

          <label className={`mt-3 flex items-center gap-3 rounded-xl bg-[#f7f4ef] p-2 ${lockPaint ? "pointer-events-none opacity-50" : ""}`}>
            <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-black/10" style={{ backgroundColor: current.hex }}>
              {current.texture && <img src={current.texture} alt="" className="absolute inset-0 h-full w-full object-cover" />}
              <span className="absolute inset-0 bg-[linear-gradient(145deg,rgba(255,255,255,0.28),transparent_42%,rgba(0,0,0,0.16))]" />
              <input
                type="color"
                aria-label={`Any colour for ${slotLabel(configuration, slot)}`}
                value={current.hex}
                disabled={lockPaint}
                onChange={(event) => setColor(slot, event.target.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] tracking-[0.18em] text-stone-500 uppercase">Custom mix</span>
              <span className="mt-0.5 block font-mono text-sm text-[#14120f] uppercase">{current.hex}</span>
            </span>
          </label>
        </div>
      )}
    </div>
  );
}

export function ConfiguratorPanel() {
  const configuration = useConfigurator((state) => state.configuration);
  const colorTarget = useConfigurator((state) => state.colorTarget);
  const closeColor = useConfigurator((state) => state.closeColor);
  const setStyle = useConfigurator((state) => state.setStyle);
  const setProduct = useConfigurator((state) => state.setProduct);
  const showHandbrake = false;
  const reset = useConfigurator((state) => state.reset);
  const gear = useConfigurator((state) => state.gear);
  const phase = useStudio((state) => state.phase);
  const step = useStudio((state) => state.step);
  const lead = useStudio((state) => state.lead);
  const openQuote = useStudio((state) => state.openQuote);
  const panelTab = useStudio((state) => state.panelTab);
  const setPanelTab = useStudio((state) => state.setPanelTab);
  const quote = buildQuote(configuration);
  const setView = useStudio((state) => state.setView);
  const skipTour = useStudio((state) => state.skipTour);

  const style = STYLES.find((item) => item.id === configuration.style) ?? STYLES[0];
  const knob = KNOBS.find((item) => item.id === configuration.knob) ?? KNOBS[0];
  const leatherSlots: ColorSlot[] = ["primary", "secondary", "accent"];
  const threadSlots: ColorSlot[] = ["thread", "threadAccent"];
  const brake = configuration.product === "brake";
  const hardwareSlots: ColorSlot[] = ["grip", "metal", "button", "trim"];
  const knobSlots: ColorSlot[] =
    configuration.knob === "ivory"
      ? ["ivoryGrip", "ivoryPattern"]
      : configuration.knob === "billet"
        ? ["billetMetal", "billetGroove"]
        : ["twinGrip", "twinLeft", "twinRight", "twinPattern"];

  useEffect(() => {
    if (colorTarget && !slotAvailable(configuration, colorTarget)) closeColor();
  }, [closeColor, colorTarget, configuration]);

  useEffect(() => {
    if (phase !== "tour") return;
    if (step === "style") setPanelTab("style");
    if (step === "leather") setPanelTab("leather");
    if (step === "knob") setPanelTab("knob");
    if (step === "quote") setPanelTab("summary");
  }, [phase, setPanelTab, step]);

  const tabs: { id: PanelTab; label: string }[] = [
    { id: "style", label: "Style" },
    { id: "leather", label: "Leather" },
    { id: "stitch", label: "Stitch" },
    { id: "knob", label: brake ? "Hardware" : "Knob" },
    { id: "summary", label: "Summary" },
  ];
  const tabAllowed = (tab: PanelTab) => {
    if (phase !== "tour") return true;
    if (step === "style") return tab === "style";
    if (step === "leather" || step === "color") return tab === "leather" || tab === "stitch";
    if (step === "knob") return tab === "knob";
    if (step === "quote") return tab === "summary";
    return false;
  };

  return (
    <aside className="flex h-full flex-col bg-[#f7f4ef]">
      <div className="border-b border-stone-200 px-5 py-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] tracking-[0.28em] uppercase"><span className="text-[#cc1a1a]">Redline</span>Goods</p>
            <p className="mt-1 text-[11px] tracking-[0.16em] text-stone-500 uppercase">Factory fit. Custom look.</p>
            <h1 className="mt-3 font-serif text-3xl leading-none text-[#14120f]">{brake ? "Handbrake" : "Shift boot"}</h1>
            <button
              type="button"
              onClick={() => {
                if (phase === "tour") skipTour();
                setView("order");
              }}
              className="mt-2 text-xs text-stone-500 underline-offset-2 hover:underline"
            >
              Order form
            </button>
          </div>
          <p className="font-serif text-2xl leading-none text-[#cc1a1a]">{money(quote.total)}</p>
        </div>
        {showHandbrake && (
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-full bg-white p-1">
          {(
            [
              ["shift", "Shift boot"],
              ["brake", "Handbrake"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={configuration.product === id}
              disabled={phase === "tour"}
              onClick={() => setProduct(id)}
              className={`rounded-full px-3 py-2 text-sm font-medium disabled:opacity-50 ${
                configuration.product === id ? "bg-[#14120f] text-[#f4efe4]" : "text-stone-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        )}
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-stone-200 px-3 py-2">
        {tabs.map((tab) => {
          const selected = panelTab === tab.id;
          const allowed = tabAllowed(tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={selected}
              disabled={!allowed}
              onClick={() => setPanelTab(tab.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-35 ${
                selected ? "bg-[#14120f] text-[#f4efe4]" : "text-stone-600 hover:bg-white"
              } ${phase === "tour" && selected ? "ring-2 ring-[#cc1a1a] ring-offset-2" : ""}`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5">
        {panelTab === "style" && (
          <section id="tour-style" className="space-y-2">
            {STYLES.map((item) => {
              const selected = item.id === configuration.style;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  disabled={phase === "tour" && (step !== "style" || item.id === configuration.style)}
                  onClick={() => setStyle(item.id as StyleId)}
                  className={`w-full rounded-xl border px-3 py-3 text-left ${
                    selected ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white hover:border-stone-400"
                  }`}
                >
                  <span className="block text-sm font-medium">{item.label}</span>
                  <span className={`mt-1 block text-xs ${selected ? "text-stone-300" : "text-stone-500"}`}>
                    {item.detail}
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {panelTab === "leather" && (
          <section id="tour-leather" className="space-y-2">
            {leatherSlots.map((slot) => (
              <ColorEditor key={slot} slot={slot} />
            ))}
          </section>
        )}

        {panelTab === "stitch" && (
          <section className="space-y-2">
            {threadSlots.some((slot) => slotAvailable(configuration, slot)) ? (
              threadSlots.map((slot) => <ColorEditor key={slot} slot={slot} />)
            ) : (
              <p className="rounded-xl bg-white px-4 py-3 text-sm text-stone-600">This cut has no decorative stitching.</p>
            )}
          </section>
        )}

        {panelTab === "knob" && (
          <section className="space-y-2">
            {brake ? (
              <>
                <p className="text-sm text-stone-600">Grip, release button, collar and base trim.</p>
                {hardwareSlots.map((slot) => (
                  <ColorEditor key={slot} slot={slot} />
                ))}
              </>
            ) : (
              <>
                <p className="text-sm text-stone-600">
                  {knob.label}. Use the pictures on the left to change the knob, then set its colours here.
                </p>
                {knobSlots.map((slot) => (
                  <ColorEditor key={slot} slot={slot} />
                ))}
              </>
            )}
          </section>
        )}

        {panelTab === "summary" && (
          <section id="tour-quote" className="space-y-4">
            <div className="rounded-xl bg-white px-4 py-3 text-sm text-stone-700">
              <p className="font-medium text-stone-900">{brake ? "Handbrake" : "Shift boot"} · {style.label}</p>
              <p className="mt-1">
                {brake ? "Lever boot" : knob.label}
                {brake ? "" : `. Shifter is in ${gear}.`}
              </p>
              <p className="mt-1">
                {choiceFor(configuration, "primary").label}
                {slotAvailable(configuration, "secondary") ? ` / ${choiceFor(configuration, "secondary").label}` : ""}
                {slotAvailable(configuration, "thread") ? ` · stitching ${choiceFor(configuration, "thread").label}` : ""}
              </p>
            </div>
            <div className="rounded-2xl bg-[#14120f] px-4 py-4 text-[#f4efe4]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] tracking-[0.22em] uppercase text-[#d7d0c4]">{lead?.quoteId ?? "Sample quote"}</p>
                  <p className="mt-1 font-serif text-3xl leading-none">{money(quote.total)}</p>
                </div>
                <button
                  type="button"
                  onClick={openQuote}
                  disabled={phase === "tour" && step !== "quote"}
                  className="rounded-full bg-[#f4efe4] px-3 py-2 text-sm font-medium text-[#14120f] disabled:opacity-60"
                >
                  Open quote
                </button>
              </div>
              <ul className="mt-3 space-y-1 text-xs text-[#d7d0c4]">
                {quote.lines.map((line) => (
                  <li key={line.label} className="flex justify-between gap-3">
                    <span>{line.label}</span>
                    <span>{money(line.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              disabled={phase === "tour"}
              onClick={reset}
              className="w-full rounded-full border border-stone-300 px-4 py-2 text-sm font-medium text-stone-800 disabled:opacity-40"
            >
              Reset options
            </button>
          </section>
        )}
      </div>
    </aside>
  );
}
