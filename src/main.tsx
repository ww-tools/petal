import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { followLight, Toasts } from "../petal";
import { App } from "./App";
import "../petal/base.css";
import "./app.css";

// With the light chosen by the switch, the computer's own does not take over on loading.
if (!new URLSearchParams(location.search).has("light")) followLight();

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
      <Toasts />
    </StrictMode>,
  );
}
