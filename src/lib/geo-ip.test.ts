import { describe, expect, it } from "vitest";
import { FALLBACK_CENTER, FALLBACK_ZOOM } from "./constants";
import { parseVercelIpCoords, parseVercelIpCountry, resolveServerMapView } from "./geo-ip";

function makeHeaders(entries: Record<string, string>) {
  const map = new Map(Object.entries(entries).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    get: (name: string) => map.get(name.toLowerCase()) ?? null,
  };
}

describe("parseVercelIpCoords", () => {
  it("parses valid Vercel IP latitude and longitude headers", () => {
    const coords = parseVercelIpCoords(
      makeHeaders({
        "x-vercel-ip-latitude": "-6.2088",
        "x-vercel-ip-longitude": "106.8456",
      }),
    );

    expect(coords).toEqual({ lat: -6.2088, lng: 106.8456 });
  });

  it("returns null for missing, invalid, or null-island coordinates", () => {
    expect(parseVercelIpCoords(makeHeaders({}))).toBeNull();
    expect(
      parseVercelIpCoords(
        makeHeaders({
          "x-vercel-ip-latitude": "abc",
          "x-vercel-ip-longitude": "106.8456",
        }),
      ),
    ).toBeNull();
    expect(
      parseVercelIpCoords(
        makeHeaders({
          "x-vercel-ip-latitude": "0",
          "x-vercel-ip-longitude": "0",
        }),
      ),
    ).toBeNull();
    expect(
      parseVercelIpCoords(
        makeHeaders({
          "x-vercel-ip-latitude": "95",
          "x-vercel-ip-longitude": "106.8456",
        }),
      ),
    ).toBeNull();
  });
});

describe("resolveServerMapView", () => {
  it("falls back to Batam center when IP headers are absent", () => {
    expect(resolveServerMapView(makeHeaders({}))).toEqual({
      lng: FALLBACK_CENTER[0],
      lat: FALLBACK_CENTER[1],
      zoom: FALLBACK_ZOOM,
    });
  });

  it("uses Vercel IP city coordinates when present", () => {
    expect(
      resolveServerMapView(
        makeHeaders({
          "x-vercel-ip-latitude": "-6.9175",
          "x-vercel-ip-longitude": "107.6191",
        }),
      ),
    ).toEqual({
      lng: 107.6191,
      lat: -6.9175,
      zoom: FALLBACK_ZOOM,
    });
  });
});

describe("parseVercelIpCountry", () => {
  it("parses valid two-letter country codes and ignores invalid values", () => {
    expect(parseVercelIpCountry(makeHeaders({ "x-vercel-ip-country": "ID" }))).toBe("id");
    expect(parseVercelIpCountry(makeHeaders({ "x-vercel-ip-country": "SG" }))).toBe("sg");
    expect(parseVercelIpCountry(makeHeaders({ "x-vercel-ip-country": "123" }))).toBeNull();
    expect(parseVercelIpCountry(makeHeaders({}))).toBeNull();
  });
});
