import { describe, expect, it } from "vitest";
import { pngFromDataUrl, prizeStatus, SCAN_TTL_MS } from "@/features/redemption/status";

const now = Date.parse("2026-12-02T08:00:00Z");
const ago = (ms: number) => new Date(now - ms).toISOString();

describe("prizeStatus", () => {
  it("is won before any scan", () => {
    expect(prizeStatus({ scanned_at: null, collected_at: null }, now)).toBe("won");
  });
  it("is waiting for 10 minutes after a scan", () => {
    expect(SCAN_TTL_MS).toBe(600_000);
    expect(prizeStatus({ scanned_at: ago(9 * 60_000), collected_at: null }, now)).toBe("waiting");
  });
  it("goes back to won once the scan is stale", () => {
    expect(prizeStatus({ scanned_at: ago(11 * 60_000), collected_at: null }, now)).toBe("won");
  });
  it("collected wins over a scan", () => {
    expect(prizeStatus({ scanned_at: ago(1000), collected_at: ago(500) }, now)).toBe("collected");
  });
});

describe("pngFromDataUrl", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  it("takes a PNG data URL", () => {
    expect(pngFromDataUrl(`data:image/png;base64,${png.toString("base64")}`)?.equals(png)).toBe(true);
  });
  it("refuses other types, non-PNG bytes and junk", () => {
    expect(pngFromDataUrl(`data:image/jpeg;base64,${png.toString("base64")}`)).toBeNull();
    expect(pngFromDataUrl(`data:image/png;base64,${Buffer.from("hello world").toString("base64")}`)).toBeNull();
    expect(pngFromDataUrl(42)).toBeNull();
  });
  it("refuses anything over 200 KB", () => {
    const big = Buffer.concat([png, Buffer.alloc(210_000)]);
    expect(pngFromDataUrl(`data:image/png;base64,${big.toString("base64")}`)).toBeNull();
  });
});
