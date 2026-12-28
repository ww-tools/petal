import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyLook, followLight, Toasts } from "../petal";
import { App } from "./App";
import "../petal/base.css";
import "./app.css";

// With the light chosen by the switch, the computer's own does not take over on loading.
const address = new URLSearchParams(location.search);
if (!address.has("light")) followLight();
applyLook();
// What the address says goes over what is remembered.
for (const name of ["colors", "type", "size"]) {
  const value = address.get(name);
  if (value) document.documentElement.dataset[name] = value;
}

// Ask for the fonts that a later page is first to use, so that moving there swaps none. index.html asks for the others.
for (const font of ["700 1rem 'Averia Sans Libre'", "400 1rem 'Averia Serif Libre'", "400 1rem 'Courier Prime'"])
  void document.fonts.load(font);

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
      <Toasts />
    </StrictMode>,
  );
}
