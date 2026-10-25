import { describe, expect, it } from "vitest";
import { replayEvents } from "../sync";
import { DEFAULT_CONFIG } from "../../engine/config";

const ev = (kind: string, payload: unknown, at: string) => ({ kind, message: kind, payload, status_diff: [], at });

describe("rebuilding history from saved events", () => {
  it("replays updates and undos in order", () => {
    const h = replayEvents(
      [
        ev("update_app", { updates: [{ kind: "update_app", appId: "APP-012", changes: { floor: "Ground" } }] }, "2026-10-25T10:00:00Z"),
        ev("undo", { undoneId: 1 }, "2026-10-25T10:01:00Z"),
        ev("withdraw", { updates: [{ kind: "withdraw", appId: "APP-017" }] }, "2026-10-25T10:02:00Z"),
        ev("first_view", { ms: 3000 }, "2026-10-25T10:03:00Z"),
        ev("update_terr", { updates: [{ kind: "update_terr", territoryId: "TER-09", changes: { openSlots: 1 } }] }, "2026-10-25T10:04:00Z"),
      ],
      DEFAULT_CONFIG,
    );
    expect(h.map((x) => x.kind)).toEqual(["withdraw", "update_terr"]);
    const last = h[h.length - 1].after;
    expect(last.withdrawn).toEqual(["APP-017"]);
    expect(last.apps["APP-012"]).toBeUndefined();
    expect(last.territories["TER-09"]).toEqual({ openSlots: 1 });
    expect(h[1].before.withdrawn).toEqual(["APP-017"]);
  });

  it("restores config changes and their undo", () => {
    const changed = { ...DEFAULT_CONFIG, minSizeSqft: 350 };
    const h = replayEvents([ev("config", { updates: [], config: changed }, "2026-10-25T10:00:00Z")], DEFAULT_CONFIG);
    expect(h[0].configAfter?.minSizeSqft).toBe(350);
    expect(h[0].configBefore?.minSizeSqft).toBe(300);
  });
});
