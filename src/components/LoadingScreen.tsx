import { useProgress } from "@react-three/drei";
import { useEffect, useState } from "react";
import { useStudio } from "../features/studio/store";

const NOTES = ["Cutting the hide", "Laying the stitches", "Mounting the knob"];

export function LoadingScreen() {
  const finishLoading = useStudio((state) => state.finishLoading);
  const { progress, active } = useProgress();
  const [ready, setReady] = useState(false);
  const shown = Math.max(8, Math.min(100, Math.round(progress)));
  const note = NOTES[Math.min(NOTES.length - 1, Math.floor(shown / 34))];

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 1100);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (ready && !active && progress >= 100) finishLoading();
  }, [active, finishLoading, progress, ready]);

  useEffect(() => {
    const timer = window.setTimeout(finishLoading, 12000);
    return () => window.clearTimeout(timer);
  }, [finishLoading]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#14120f] px-8 py-10 text-[#f4efe4]">
      <p className="text-xs tracking-[0.35em] uppercase"><span className="text-[#cc1a1a]">Redline</span>Goods</p>
      <div className="max-w-xl">
        <p className="text-xs tracking-[0.28em] text-[#cc1a1a] uppercase">Factory fit. Custom look.</p>
        <p className="mt-4 font-serif text-5xl leading-none sm:text-7xl">The boot, cut to order.</p>
        <p className="mt-6 max-w-sm text-sm text-[#d7d0c4]">{note}</p>
      </div>
      <div>
        <div className="mb-3 flex items-center justify-between text-xs tracking-[0.2em] uppercase">
          <span>Preparing the studio</span>
          <span>{shown}%</span>
        </div>
        <div className="h-px bg-white/20">
          <div className="h-px bg-[#cc1a1a] transition-all duration-300" style={{ width: `${shown}%` }} />
        </div>
      </div>
    </div>
  );
}
