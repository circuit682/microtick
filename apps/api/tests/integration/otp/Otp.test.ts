import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createServer } from "../../../src/server.js";

import { prisma } from "@infrastructure/database/prisma.js";
import type { OtpDeliveryProvider } from "@infrastructure/otp/OtpDeliveryService.js";

describe("OTP", () => {
  beforeEach(async () => {
    await prisma.otpChallenge.deleteMany();
  });

  afterEach(async () => {
    await prisma.otpChallenge.deleteMany();
  });

  it("creates an OTP challenge and delivers the generated code", async () => {
    const delivered: {
      phoneNumber: string;
      message: string;
    }[] = [];

    const provider: OtpDeliveryProvider = {
      send: async (phoneNumber, message) => {
        delivered.push({
          phoneNumber,
          message,
        });
      },
    };

    const server = createServer(provider);

    const response = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: {
        phoneNumber: "0712345678",
      },
    });

    expect(response.statusCode).toBe(201);

    const body = response.json();

    expect(body.challengeId).toEqual(expect.any(String));
    expect(body.phoneNumber).toBe("254712345678");
    expect(body.expiresAt).toEqual(expect.any(String));

    expect(delivered).toHaveLength(1);
    expect(delivered[0]?.phoneNumber).toBe("254712345678");
    expect(delivered[0]?.message).toMatch(
      /^Your MicroTick verification code is: \d{6}$/,
    );

    const stored = await prisma.otpChallenge.findUnique({
      where: {
        id: body.challengeId,
      },
    });

    expect(stored).not.toBeNull();
    expect(stored?.phoneNumber).toBe("254712345678");
    expect(stored?.codeHash).toBeTruthy();
    expect(stored?.codeHash).not.toContain(
      delivered[0]?.message.split(": ").at(-1) ?? "",
    );

    await server.close();
  });

  it("verifies a delivered OTP code", async () => {
    let deliveredCode: string | undefined;

    const provider: OtpDeliveryProvider = {
      send: async (_phoneNumber, message) => {
        deliveredCode = message.split(": ").at(-1);
      },
    };

    const server = createServer(provider);

    const challengeResponse = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: {
        phoneNumber: "0712345678",
      },
    });

    expect(challengeResponse.statusCode).toBe(201);

    const challenge = challengeResponse.json();

    expect(deliveredCode).toMatch(/^\d{6}$/);

    const verifyResponse = await server.inject({
      method: "POST",
      url: "/otp/verify",
      payload: {
        challengeId: challenge.challengeId,
        phoneNumber: "0712345678",
        code: deliveredCode,
      },
    });

    expect(verifyResponse.statusCode).toBe(200);
    expect(verifyResponse.json()).toEqual({
      verified: true,
    });

    await server.close();
  });

  it("rejects an incorrect OTP code", async () => {
    const provider: OtpDeliveryProvider = {
      send: async () => undefined,
    };

    const server = createServer(provider);

    const challengeResponse = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: {
        phoneNumber: "0712345678",
      },
    });

    expect(challengeResponse.statusCode).toBe(201);

    const challenge = challengeResponse.json();

    const verifyResponse = await server.inject({
      method: "POST",
      url: "/otp/verify",
      payload: {
        challengeId: challenge.challengeId,
        phoneNumber: "0712345678",
        code: "000000",
      },
    });

    expect(verifyResponse.statusCode).toBe(200);
    expect(verifyResponse.json()).toEqual({
      verified: false,
    });

    await server.close();
  });

  it("rejects an OTP code for a different phone number", async () => {
    let deliveredCode: string | undefined;

    const provider: OtpDeliveryProvider = {
      send: async (_phoneNumber, message) => {
        deliveredCode = message.split(": ").at(-1);
      },
    };

    const server = createServer(provider);

    const challengeResponse = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: {
        phoneNumber: "0712345678",
      },
    });

    expect(challengeResponse.statusCode).toBe(201);

    const challenge = challengeResponse.json();

    const verifyResponse = await server.inject({
      method: "POST",
      url: "/otp/verify",
      payload: {
        challengeId: challenge.challengeId,
        phoneNumber: "0798765432",
        code: deliveredCode,
      },
    });

    expect(verifyResponse.statusCode).toBe(200);
    expect(verifyResponse.json()).toEqual({
      verified: false,
    });

    await server.close();
  });

  it("rejects an expired OTP code", async () => {
    let deliveredCode: string | undefined;

    const provider: OtpDeliveryProvider = {
      send: async (_phoneNumber, message) => {
        deliveredCode = message.split(": ").at(-1);
      },
    };

    const server = createServer(provider);

    const challengeResponse = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: {
        phoneNumber: "0712345678",
      },
    });

    expect(challengeResponse.statusCode).toBe(201);

    const challenge = challengeResponse.json();

    await prisma.otpChallenge.update({
      where: {
        id: challenge.challengeId,
      },
      data: {
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    const verifyResponse = await server.inject({
      method: "POST",
      url: "/otp/verify",
      payload: {
        challengeId: challenge.challengeId,
        phoneNumber: "0712345678",
        code: deliveredCode,
      },
    });

    expect(verifyResponse.statusCode).toBe(200);
    expect(verifyResponse.json()).toEqual({
      verified: false,
    });

    await server.close();
  });

  it.each([
    ["0712345678", "+254712345678"],
    ["+254712345678", "0712345678"],
    ["254712345678", "254712345678"],
  ])(
    "verifies equivalent representations across OTP request and verification (%s -> %s)",
    async (requestPhone, verifyPhone) => {
      let deliveredCode: string | undefined;
      const delivered: string[] = [];
      const provider: OtpDeliveryProvider = {
        send: async (phoneNumber, message) => {
          delivered.push(phoneNumber);
          deliveredCode = message.split(": ").at(-1);
        },
      };
      const server = createServer(provider);

      const challengeResponse = await server.inject({
        method: "POST",
        url: "/otp/challenge",
        payload: { phoneNumber: requestPhone },
      });
      expect(challengeResponse.statusCode).toBe(201);
      expect(challengeResponse.json().phoneNumber).toBe("254712345678");
      expect(delivered).toEqual(["254712345678"]);

      const challengeId = challengeResponse.json().challengeId as string;
      const stored = await prisma.otpChallenge.findUnique({
        where: { id: challengeId },
      });
      expect(stored?.phoneNumber).toBe("254712345678");

      const verifyResponse = await server.inject({
        method: "POST",
        url: "/otp/verify",
        payload: {
          challengeId,
          phoneNumber: verifyPhone,
          code: deliveredCode,
        },
      });
      expect(verifyResponse.statusCode).toBe(200);
      expect(verifyResponse.json()).toEqual({ verified: true });

      const consumed = await prisma.otpChallenge.findUnique({
        where: { id: challengeId },
      });
      expect(consumed?.consumedAt).not.toBeNull();

      await server.close();
    },
  );

  it("returns PHONE_NUMBER_INVALID before persistence or delivery for malformed input", async () => {
    const send = vi.fn(async () => {});
    const server = createServer({ send });

    const response = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: { phoneNumber: "not-a-phone" },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      code: "PHONE_NUMBER_INVALID",
      message: "Phone number must be a valid Kenyan mobile number.",
    });
    expect(send).not.toHaveBeenCalled();
    expect(await prisma.otpChallenge.count()).toBe(0);

    await server.close();
  });

  it("rejects malformed standalone verification before consuming a challenge", async () => {
    let deliveredCode: string | undefined;
    const server = createServer({
      send: async (_phoneNumber, message) => {
        deliveredCode = message.split(": ").at(-1);
      },
    });

    const challengeResponse = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: { phoneNumber: "254712345678" },
    });
    const challengeId = challengeResponse.json().challengeId as string;

    const response = await server.inject({
      method: "POST",
      url: "/otp/verify",
      payload: {
        challengeId,
        phoneNumber: "not-a-phone",
        code: deliveredCode,
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      code: "PHONE_NUMBER_INVALID",
      message: "Phone number must be a valid Kenyan mobile number.",
    });
    expect(
      (await prisma.otpChallenge.findUnique({ where: { id: challengeId } }))
        ?.consumedAt,
    ).toBeNull();

    await server.close();
  });

  it("preserves persistence-before-delivery and returns the generic provider failure", async () => {
    const server = createServer({
      send: async () => {
        throw new Error("mock delivery failure");
      },
    });

    const response = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: { phoneNumber: "0712345678" },
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      message: "Internal server error.",
    });
    expect(await prisma.otpChallenge.count()).toBe(1);
    expect(
      (
        await prisma.otpChallenge.findFirst({
          orderBy: { expiresAt: "desc" },
        })
      )?.phoneNumber,
    ).toBe("254712345678");

    await server.close();
  });

  it("returns an internal error for a persisted noncanonical OTP record", async () => {
    const corrupt = await prisma.otpChallenge.create({
      data: {
        id: "challenge-corrupt-phone",
        phoneNumber: "0712345678",
        codeHash: "fixture-hash",
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const server = createServer({ send: async () => {} });

    const response = await server.inject({
      method: "POST",
      url: "/otp/verify",
      payload: {
        challengeId: corrupt.id,
        phoneNumber: "0712345678",
        code: "123456",
      },
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      message: "Internal server error.",
    });
    expect(response.body).not.toContain("0712345678");
    expect(response.body).not.toContain("fixture-hash");

    await server.close();
  });
});
