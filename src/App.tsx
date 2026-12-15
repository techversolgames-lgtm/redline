import { ClientOrderPage } from "./components/ClientOrderPage";
import { EmbedPreview } from "./components/EmbedPreview";

function route() {
  const embed = new URLSearchParams(window.location.search).get("embed") === "1";
  if (embed) return <EmbedPreview />;
  return <ClientOrderPage />;
}

export function App() {
  return route();
}
