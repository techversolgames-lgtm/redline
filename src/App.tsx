import { ConfiguratorPanel } from "./components/ConfiguratorPanel";
import { LeadGate } from "./components/LeadGate";
import { LoadingScreen } from "./components/LoadingScreen";
import { ProductViewer } from "./components/ProductViewer";
import { QuoteSheet } from "./components/QuoteSheet";
import { useStudio } from "./features/studio/store";

export function App() {
  const phase = useStudio((state) => state.phase);
  const quoteOpen = useStudio((state) => state.quoteOpen);

  return (
    <div className="relative grid h-screen grid-rows-[minmax(420px,1fr)_auto] bg-[#f3efe8] lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-1">
      <ProductViewer />
      <ConfiguratorPanel />
      {phase === "loading" && <LoadingScreen />}
      {phase === "lead" && <LeadGate />}
      {quoteOpen && <QuoteSheet />}
    </div>
  );
}
