import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createServer } from "../../../src/server.js";

import { prisma } from "@infrastructure/database/prisma.js";
import type { OtpDeliveryProvider } from "@infrastructure/otp/OtpDeliveryService.js";

describe("Customer authentication", () => {
  beforeEach(async () => {
    await prisma.session.deleteMany();
    await prisma.otpChallenge.deleteMany();
    await prisma.customer.deleteMany();
  });

  afterEach(async () => {
    await prisma.session.deleteMany();
    await prisma.otpChallenge.deleteMany();
    await prisma.customer.deleteMany();
  });

  it("authenticates a customer with a valid OTP and returns an access token", async () => {
    let deliveredCode: string | undefined;

    const provider: OtpDeliveryProvider = {
      send: async (_phoneNumber, message) => {
        deliveredCode = message.split(": ").at(-1);
      },
    };

    const customer = await prisma.customer.create({
      data: {
        id: "customer-auth-001",
        phoneNumber: "254712345678",
      },
    });

    const server = createServer(provider);

    const challengeResponse = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: {
        phoneNumber: customer.phoneNumber,
      },
    });

    expect(challengeResponse.statusCode).toBe(201);
    expect(deliveredCode).toMatch(/^\d{6}$/);

    const sessionExpiresAt = new Date(Date.now() + 60 * 60 * 1000);

    const authenticationResponse = await server.inject({
      method: "POST",
      url: "/auth/authenticate",
      payload: {
        phoneNumber: customer.phoneNumber,
        verificationCode: deliveredCode,
        sessionExpiresAt: sessionExpiresAt.toISOString(),
      },
    });

    expect(authenticationResponse.statusCode).toBe(200);

    const body = authenticationResponse.json();

    expect(body).toEqual({
      customer: {
        id: customer.id,
        phoneNumber: customer.phoneNumber,
      },
      sessionId: expect.any(String),
      accessToken: expect.any(String),
    });

    const session = await prisma.session.findUnique({
      where: {
        id: body.sessionId,
      },
    });

    expect(session).not.toBeNull();
    expect(session?.customerId).toBe(customer.id);
    expect(session?.status).toBe("ACTIVE");
    expect(session?.expiresAt.toISOString()).toBe(
      sessionExpiresAt.toISOString(),
    );

    const protectedResponse = await server.inject({
      method: "GET",
      url: `/customers/${customer.id}`,
      headers: {
        authorization: `Bearer ${body.accessToken}`,
      },
    });

    expect(protectedResponse.statusCode).toBe(200);

    expect(protectedResponse.json()).toEqual({
      id: customer.id,
      phoneNumber: customer.phoneNumber,
    });

    await server.close();
  });

  it("rejects an invalid OTP without creating a session", async () => {
    const customer = await prisma.customer.create({
      data: {
        id: "customer-auth-002",
        phoneNumber: "254798765432",
      },
    });

    const provider: OtpDeliveryProvider = {
      send: async () => undefined,
    };

    const server = createServer(provider);

    const challengeResponse = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: {
        phoneNumber: customer.phoneNumber,
      },
    });

    expect(challengeResponse.statusCode).toBe(201);

    const sessionExpiresAt = new Date(Date.now() + 60 * 60 * 1000);

    const authenticationResponse = await server.inject({
      method: "POST",
      url: "/auth/authenticate",
      payload: {
        phoneNumber: customer.phoneNumber,
        verificationCode: "000000",
        sessionExpiresAt: sessionExpiresAt.toISOString(),
      },
    });

    expect(authenticationResponse.statusCode).toBe(401);

    expect(authenticationResponse.json()).toEqual({
      code: "AUTH_INVALID_VERIFICATION_CODE",
      message: "Invalid verification code.",
    });

    const session = await prisma.session.findFirst({
      where: {
        customerId: customer.id,
      },
    });

    expect(session).toBeNull();

    await server.close();
  });

  it.each([
    ["0712345678", "+254712345678"],
    ["+254712345678", "0712345678"],
    ["254712345678", "254712345678"],
  ])(
    "authenticates with equivalent phone formats (%s -> %s)",
    async (requestPhone, authenticationPhone) => {
      let deliveredCode: string | undefined;
      const deliveredPhones: string[] = [];
      const provider: OtpDeliveryProvider = {
        send: async (phoneNumber, message) => {
          deliveredPhones.push(phoneNumber);
          deliveredCode = message.split(": ").at(-1);
        },
      };
      const customer = await prisma.customer.create({
        data: {
          id: `customer-cross-format-${requestPhone.replace(/\D/g, "")}`,
          phoneNumber: "254712345678",
        },
      });
      const server = createServer(provider);

      const challengeResponse = await server.inject({
        method: "POST",
        url: "/otp/challenge",
        payload: { phoneNumber: requestPhone },
      });
      expect(challengeResponse.statusCode).toBe(201);
      expect(challengeResponse.json().phoneNumber).toBe(customer.phoneNumber);
      expect(deliveredPhones).toEqual([customer.phoneNumber]);

      const challengeId = challengeResponse.json().challengeId as string;
      const sessionExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      const authenticationResponse = await server.inject({
        method: "POST",
        url: "/auth/authenticate",
        payload: {
          phoneNumber: authenticationPhone,
          verificationCode: deliveredCode,
          sessionExpiresAt: sessionExpiresAt.toISOString(),
        },
      });
      expect(authenticationResponse.statusCode).toBe(200);
      const body = authenticationResponse.json();
      expect(body.customer).toEqual({
        id: customer.id,
        phoneNumber: customer.phoneNumber,
      });

      const persistedChallenge = await prisma.otpChallenge.findUnique({
        where: { id: challengeId },
      });
      expect(persistedChallenge?.phoneNumber).toBe(customer.phoneNumber);
      expect(persistedChallenge?.consumedAt).not.toBeNull();

      const session = await prisma.session.findUnique({
        where: { id: body.sessionId },
      });
      expect(session?.customerId).toBe(customer.id);
      expect(session?.status).toBe("ACTIVE");

      const protectedResponse = await server.inject({
        method: "GET",
        url: `/customers/${customer.id}`,
        headers: { authorization: `Bearer ${body.accessToken}` },
      });
      expect(protectedResponse.statusCode).toBe(200);
      expect(protectedResponse.json()).toEqual({
        id: customer.id,
        phoneNumber: customer.phoneNumber,
      });

      const replayResponse = await server.inject({
        method: "POST",
        url: "/auth/authenticate",
        payload: {
          phoneNumber: requestPhone,
          verificationCode: deliveredCode,
          sessionExpiresAt: sessionExpiresAt.toISOString(),
        },
      });
      expect(replayResponse.statusCode).toBe(401);
      expect(replayResponse.json()).toMatchObject({
        code: "AUTH_INVALID_VERIFICATION_CODE",
      });

      await server.close();
    },
  );

  it("rejects malformed authentication before consuming an OTP or creating a session", async () => {
    let deliveredCode: string | undefined;
    const customer = await prisma.customer.create({
      data: {
        id: "customer-auth-malformed",
        phoneNumber: "254712345678",
      },
    });
    const provider: OtpDeliveryProvider = {
      send: async (_phoneNumber, message) => {
        deliveredCode = message.split(": ").at(-1);
      },
    };
    const server = createServer(provider);

    const challengeResponse = await server.inject({
      method: "POST",
      url: "/otp/challenge",
      payload: { phoneNumber: customer.phoneNumber },
    });
    const challengeId = challengeResponse.json().challengeId as string;

    const response = await server.inject({
      method: "POST",
      url: "/auth/authenticate",
      payload: {
        phoneNumber: "not-a-phone",
        verificationCode: deliveredCode,
        sessionExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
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
    expect(
      await prisma.session.count({ where: { customerId: customer.id } }),
    ).toBe(0);

    await server.close();
  });

  it("rejects a verified unregistered phone after consuming OTP without creating a session", async () => {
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
      payload: { phoneNumber: "0712345678" },
    });
    expect(challengeResponse.statusCode).toBe(201);
    const challengeId = challengeResponse.json().challengeId as string;

    const response = await server.inject({
      method: "POST",
      url: "/auth/authenticate",
      payload: {
        phoneNumber: "+254712345678",
        verificationCode: deliveredCode,
        sessionExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({
      code: "AUTH_CUSTOMER_NOT_FOUND",
      message: "Customer not found.",
    });
    expect(
      (await prisma.otpChallenge.findUnique({ where: { id: challengeId } }))
        ?.consumedAt,
    ).not.toBeNull();
    expect(await prisma.session.count()).toBe(0);

    await server.close();
  });
});
