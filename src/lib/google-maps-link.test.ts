import { describe, expect, it, vi } from "vitest";
import {
  isAllowedGoogleMapsUrl,
  parseGoogleMapsInput,
  resolveGoogleMapsLink,
} from "./google-maps-link";

describe("parseGoogleMapsInput", () => {
  it("parses raw lat, lng coordinates", () => {
    expect(parseGoogleMapsInput("1.13015, 104.04561")).toEqual({
      lat: 1.13015,
      lng: 104.04561,
      name: null,
    });
    expect(parseGoogleMapsInput("-6.27734,106.79801")).toEqual({
      lat: -6.27734,
      lng: 106.79801,
      name: null,
    });
  });

  it("prefers exact !8m2!3d...!4d... pin coordinates over @lat,lng camera center", () => {
    const url =
      "https://www.google.com/maps/place/Fore+Coffee+-+Mega+Mall+Batam/@1.1290000,104.0540000,17z/data=!3m1!4b1!4m6!3m5!1s0x31d989!8m2!3d1.1297878!4d104.0558291!16s%2Fg%2F11x";
    expect(parseGoogleMapsInput(url)).toEqual({
      lat: 1.1297878,
      lng: 104.0558291,
      name: "Fore Coffee - Mega Mall Batam",
    });
  });

  it("parses query param coordinates (?q=lat,lng) and @lat,lng fallback", () => {
    expect(parseGoogleMapsInput("https://maps.google.com/maps?q=1.13533,104.00779")).toEqual({
      lat: 1.13533,
      lng: 104.00779,
      name: null,
    });
    expect(
      parseGoogleMapsInput("https://www.google.co.id/maps/place/Kopi+Ruang/@1.1304,104.0532,18z"),
    ).toEqual({
      lat: 1.1304,
      lng: 104.0532,
      name: "Kopi Ruang",
    });
  });

  it("rejects non-Google hosts and invalid coordinates", () => {
    expect(parseGoogleMapsInput("https://evil.example.com/maps/@1.13,104.03,17z")).toBeNull();
    expect(parseGoogleMapsInput("95.0, 104.0")).toBeNull();
    expect(parseGoogleMapsInput("0, 0")).toBeNull();
  });
});

describe("isAllowedGoogleMapsUrl", () => {
  it("allows only Google Maps and Google Maps shortlink URLs", () => {
    expect(isAllowedGoogleMapsUrl(new URL("https://maps.app.goo.gl/abc123"))).toBe(true);
    expect(isAllowedGoogleMapsUrl(new URL("https://goo.gl/maps/abc123"))).toBe(true);
    expect(isAllowedGoogleMapsUrl(new URL("https://www.google.com/maps/place/Test"))).toBe(true);
    expect(isAllowedGoogleMapsUrl(new URL("https://goo.gl/other"))).toBe(false);
    expect(isAllowedGoogleMapsUrl(new URL("http://169.254.169.254/latest/meta-data"))).toBe(false);
    expect(isAllowedGoogleMapsUrl(new URL("https://www.google.com/search?q=test"))).toBe(false);
  });
});

describe("resolveGoogleMapsLink", () => {
  it("follows allowlisted shortlink redirects and extracts coordinates", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      status: 302,
      ok: false,
      headers: new Headers({
        location:
          "https://www.google.com/maps/place/Fore+Coffee+Batam/@1.1301,104.0456,17z/data=!8m2!3d1.130222!4d104.045777",
      }),
    });

    const result = await resolveGoogleMapsLink("https://maps.app.goo.gl/AbCdEf", {
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      ok: true,
      data: {
        lat: 1.130222,
        lng: 104.045777,
        name: "Fore Coffee Batam",
      },
    });
  });

  it("blocks redirects to non-Google hosts (SSRF guard)", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      status: 302,
      ok: false,
      headers: new Headers({
        location: "http://127.0.0.1:8080/internal",
      }),
    });

    const result = await resolveGoogleMapsLink("https://maps.app.goo.gl/AbCdEf", {
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(result).toEqual({ ok: false, code: "UNSUPPORTED_URL" });
  });

  it("falls back to staticmap center in HTML when final URL lacks coordinates", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        status: 302,
        ok: false,
        headers: new Headers({
          location: "https://www.google.com/maps?cid=123456",
        }),
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers(),
        text: async () =>
          '<meta content="https://maps.google.com/maps/api/staticmap?center=1.1309%2C104.0491&amp;zoom=17" property="og:image">',
      });

    const result = await resolveGoogleMapsLink("https://maps.app.goo.gl/CidOnly", {
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(result).toEqual({
      ok: true,
      data: {
        lat: 1.1309,
        lng: 104.0491,
        name: null,
      },
    });
  });
});
