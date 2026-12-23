import "@fontsource/bungee/latin-400.css";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-700-italic.css";
import "./ui/style.css";
import { createRoot } from "react-dom/client";
import { Game } from "./session/game";
import { App } from "./ui/app";

performance.setResourceTimingBufferSize(1000);
const game = new Game(document.getElementById("scene") as HTMLCanvasElement, document.getElementById("hud")!);
createRoot(document.getElementById("app")!).render(<App game={game} />);
if (new URLSearchParams(location.search).has("debug")) (window as unknown as { farestorm: Game }).farestorm = game;
const booted = game.boot();
if (import.meta.env.PROD && "serviceWorker" in navigator && location.protocol !== "file:") {
  // Once everything has loaded, hand the worker the list of files used so the next visit works offline.
  void Promise.all([navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready), booted]).then(([r]) => r.active?.postMessage({ urls: performance.getEntriesByType("resource").map((e) => e.name.split("?")[0]) })).catch(() => undefined);
}
