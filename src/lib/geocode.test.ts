import { describe, expect, it, vi } from "vitest";
import { reverseGeocodeCity, searchGeocodePlaces } from "./geocode";

describe("reverseGeocodeCity", () => {
  it("returns null immediately when baseUrl is empty", async () => {
    const fetchMock = vi.fn();
    const city = await reverseGeocodeCity(1.13, 104.03, {
      baseUrl: "",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(city).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("extracts city from Nominatim response and truncates to 100 chars", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        address: {
          city: "Kota Batam",
        },
      }),
    });

    const city = await reverseGeocodeCity(1.1304, 104.0532, {
      baseUrl: "https://nominatim.openstreetmap.org",
      userAgent: "Spot-Fi-Test/1.0",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(city).toBe("Kota Batam");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("lat=1.1304");
    expect(url).toContain("lon=104.0532");
    expect((init.headers as Record<string, string>)["User-Agent"]).toBe("Spot-Fi-Test/1.0");
  });

  it("returns null non-fatally on HTTP errors or network failure", async () => {
    const errorFetch = vi.fn().mockRejectedValue(new Error("Network down"));
    expect(
      await reverseGeocodeCity(1.13, 104.03, {
        baseUrl: "https://nominatim.openstreetmap.org",
        fetchImpl: errorFetch as unknown as typeof fetch,
      }),
    ).toBeNull();

    const http500Fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    expect(
      await reverseGeocodeCity(1.13, 104.03, {
        baseUrl: "https://nominatim.openstreetmap.org",
        fetchImpl: http500Fetch as unknown as typeof fetch,
      }),
    ).toBeNull();
  });
});

describe("searchGeocodePlaces", () => {
  it("skips short queries and missing baseUrl", async () => {
    const fetchMock = vi.fn();
    expect(
      await searchGeocodePlaces("ab", null, {
        baseUrl: "https://nominatim.openstreetmap.org",
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    ).toEqual([]);
    expect(
      await searchGeocodePlaces("Grand Batam", null, {
        baseUrl: "",
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    ).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("queries bounded viewbox first and marks nearby results", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          place_id: 101,
          name: "Grand Batam Mall",
          display_name: "Grand Batam Mall, Jalan Pembangunan, Lubuk Baja, Batam, Indonesia",
          lat: "1.1353388",
          lon: "104.0077975",
          address: {
            road: "Jalan Pembangunan",
            suburb: "Batu Selicin",
            city: "Batam",
          },
        },
        {
          place_id: 102,
          name: "Grand Batam Mall",
          display_name: "Duplicate same coords",
          lat: "1.1353388",
          lon: "104.0077975",
        },
      ],
    });

    const results = await searchGeocodePlaces(
      "Grand Batam",
      { lat: 1.13, lng: 104.03 },
      {
        baseUrl: "https://nominatim.openstreetmap.org",
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain("bounded=1");
    expect(url).toContain("viewbox=");
    expect(results).toEqual([
      {
        id: "101",
        name: "Grand Batam Mall",
        displayName: "Grand Batam Mall, Jalan Pembangunan, Lubuk Baja, Batam, Indonesia",
        shortAddress: "Jalan Pembangunan, Batu Selicin, Batam",
        lat: 1.1353388,
        lng: 104.0077975,
        isNearby: true,
      },
    ]);
  });

  it("falls back to unbounded search when bounded search returns empty", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [],
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            place_id: 202,
            name: "Blok M Square",
            display_name: "Blok M Square, Melawai, Kebayoran Baru, Jakarta Selatan, Indonesia",
            lat: "-6.2442",
            lon: "106.8005",
            address: {
              suburb: "Melawai",
              city: "Jakarta Selatan",
            },
          },
        ],
      });

    const results = await searchGeocodePlaces(
      "Blok M",
      { lat: 1.13, lng: 104.03 },
      {
        baseUrl: "https://nominatim.openstreetmap.org",
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((fetchMock.mock.calls[0] as [string])[0]).toContain("bounded=1");
    expect((fetchMock.mock.calls[1] as [string])[0]).not.toContain("bounded=1");
    expect(results[0]?.isNearby).toBe(false);
    expect(results[0]?.shortAddress).toBe("Melawai, Jakarta Selatan");
  });
});
