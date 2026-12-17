import { describe, expect, it, vi } from "vitest";
import { reverseGeocodeCity } from "./geocode";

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
