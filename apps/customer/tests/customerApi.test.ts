import { afterEach, describe, expect, it, vi } from "vitest";
import { requestOtp } from "../src/customerApi.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("requestOtp", () => {
  it("sends the phone number to the OTP challenge endpoint", async () => {
    const responseBody = {
      challengeId: "challenge-123",
      phoneNumber: "+254712345678",
      expiresAt: "2026-10-12T01:00:00.000Z",
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(responseBody), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    const result = await requestOtp(
      "http://localhost:3000",
      "+254712345678",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/otp/challenge",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: "+254712345678" }),
      },
    );

    expect(result).toEqual(responseBody);
  });

  it("rejects when the API does not accept the OTP request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "Service unavailable" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      requestOtp("http://localhost:3000", "+254712345678"),
    ).rejects.toThrow("OTP request failed (503).");
  });
});
