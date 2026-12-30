import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyLook, followLight, Toasts } from "petal";
import { App } from "./App";
import "petal/base.css";
import "./app.css";

const html = document.documentElement;
// followLight wipes to another light a moment later, over what the address says. So the page is first put in the light
// it will ask for (the computer's, or the remembered one through applyLook), and it finds nothing to do.
html.dataset.light = matchMedia("(prefers-color-scheme: dark)").matches ? "lamplight" : "day";
applyLook();
followLight();
// What the address says goes over what is remembered.
const address = new URLSearchParams(location.search);
for (const name of ["light", "colors", "type", "size"]) {
  const value = address.get(name);
  if (value) html.dataset[name] = value;
}

// Ask for the font of code, which a later page is first to use, so that moving there swaps none.
void document.fonts.load("400 1rem 'Courier Prime'");

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
      <Toasts />
    </StrictMode>,
  );
}
