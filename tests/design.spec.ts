// Every screen listed in design-pages.json is held to petal/DESIGN.md. Add each new screen there.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { designTests } from "../petal/design/design.spec";

designTests({ test, expect }, JSON.parse(readFileSync(new URL("design-pages.json", import.meta.url), "utf8")));
