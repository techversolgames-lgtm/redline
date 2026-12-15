import { useEffect, useLayoutEffect, useRef } from "react";
import { COLOR_FIELDS } from "../config/colors";
import { useConfigurator } from "../features/configurator/store";
import { useStudio, type TourStep } from "../features/studio/store";

const BOOT_SLOTS = new Set(["primary", "secondary", "accent", "thread", "threadAccent"]);

const STEPS: { id: TourStep; title: string; body: string }[] = [
  {
    id: "style",
    title: "Choose the cut",
    body: "Click a different boot style on the right. The other controls stay locked until you do.",
  },
  {
    id: "leather",
    title: "Open the leather",
    body: "Open the Leather or Stitch tab, or click the boot. That part’s colours open there.",
  },
  {
    id: "color",
    title: "Change the colour",
    body: "Pick a swatch, or any colour from the spectrum, on the part you just opened.",
  },
  {
    id: "gear",
    title: "Shift a gear",
    body: "Press a gear that is not already selected. Watch the leather follow the lever.",
  },
  {
    id: "knob",
    title: "Swap the knob",
    body: "Click a different knob picture on the left. The ball on the boot changes.",
  },
  {
    id: "quote",
    title: "Open your quote",
    body: "On the Summary tab, click Open quote. That sheet is the build you just made.",
  },
];

export function Tutorial() {
  const step = useStudio((state) => state.step);
  const phase = useStudio((state) => state.phase);
  const quoteOpen = useStudio((state) => state.quoteOpen);
  const advanceTour = useStudio((state) => state.advanceTour);
  const configuration = useConfigurator((state) => state.configuration);
  const gear = useConfigurator((state) => state.gear);
  const colorTarget = useConfigurator((state) => state.colorTarget);
  const snap = useRef({ style: configuration.style, knob: configuration.knob, gear, target: colorTarget, color: "" });
  const index = STEPS.findIndex((item) => item.id === step);
  const current = STEPS[index] ?? STEPS[0];

  useLayoutEffect(() => {
    snap.current = {
      style: configuration.style,
      knob: configuration.knob,
      gear,
      target: colorTarget,
      color: colorTarget ? configuration[COLOR_FIELDS[colorTarget]] : "",
    };
  }, [step]);

  useEffect(() => {
    if (phase !== "tour") return;
    const start = snap.current;
    const done =
      (step === "style" && configuration.style !== start.style) ||
      (step === "leather" && colorTarget !== start.target && !!colorTarget && BOOT_SLOTS.has(colorTarget)) ||
      (step === "color" &&
        !!colorTarget &&
        configuration[COLOR_FIELDS[colorTarget]] !== start.color) ||
      (step === "gear" && gear !== start.gear) ||
      (step === "knob" && configuration.knob !== start.knob);
    if (!done) return;
    const timer = window.setTimeout(advanceTour, 450);
    return () => window.clearTimeout(timer);
  }, [advanceTour, colorTarget, configuration, gear, phase, step]);

  useEffect(() => {
    if (phase === "tour" && step === "quote" && quoteOpen) advanceTour();
  }, [advanceTour, phase, quoteOpen, step]);

  return (
    <aside
      className={`absolute z-20 w-[min(18rem,calc(100%-2rem))] rounded-3xl bg-[#14120f] p-4 text-[#f4efe4] shadow-2xl ${
        step === "knob" ? "right-4 bottom-20" : "top-4 right-4"
      }`}
    >
      <p className="text-[11px] tracking-[0.22em] uppercase text-[#d7d0c4]">Do this step to continue</p>
      <ol className="mt-3 space-y-2">
        {STEPS.map((item, itemIndex) => {
          const state = itemIndex < index ? "done" : itemIndex === index ? "now" : "later";
          return (
            <li key={item.id} className={`flex gap-2 text-sm ${state === "later" ? "text-[#8c867c]" : ""}`}>
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                  state === "done" ? "bg-[#f4efe4] text-[#14120f]" : state === "now" ? "bg-[#c8893a] text-[#14120f]" : "border border-white/20"
                }`}
              >
                {state === "done" ? "✓" : itemIndex + 1}
              </span>
              <span className={state === "now" ? "font-medium" : ""}>{item.title}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-sm leading-6 text-[#d7d0c4]">{current.body}</p>
    </aside>
  );
}
