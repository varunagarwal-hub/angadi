import { it } from "vitest";
import { runEngine, toEngineInput } from "../run";
import { DEFAULT_CONFIG } from "../config";
import { partnerMessage, type Lang } from "../../i18n/templates";
import { stress } from "./helpers";
it.runIf(!!process.env.MSG)("prints messages", () => {
  const r = runEngine(toEngineInput(stress()), { today: "2026-10-25" });
  for (const spec of process.env.MSG!.split(",")) {
    const [id, l] = spec.split(":");
    console.log(`\n===== ${id} ${l}\n` + partnerMessage(r.decisions[id], { result: r, config: DEFAULT_CONFIG }, l as Lang));
  }
});
