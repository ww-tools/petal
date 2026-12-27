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

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
      <Toasts />
    </StrictMode>,
  );
}
