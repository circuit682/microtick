import { describe, expect, it } from "vitest";

import { CreateOtpChallenge } from "@application/otp/CreateOtpChallenge.js";
import type { OtpChallengeRepository } from "@application/ports/OtpChallengeRepository.js";
import type { OtpCodeGenerator } from "@application/ports/OtpCodeGenerator.js";
import type { OtpCodeHasher } from "@application/ports/OtpCodeHasher.js";
import { OtpChallenge, PhoneNumber } from "@domain";
import type { IdentifierGenerator } from "@shared";

describe("CreateOtpChallenge", () => {
  function createRepository(): {
    repository: OtpChallengeRepository;
    saved: OtpChallenge[];
  } {
    const saved: OtpChallenge[] = [];

    const repository: OtpChallengeRepository = {
      save: async (challenge) => {
        saved.push(challenge);
      },

      findById: async (id) =>
        saved.find((challenge) => challenge.id === id) ?? null,

      findLatestByPhoneNumber: async (phoneNumber) =>
        [...saved]
          .filter((challenge) => challenge.phoneNumber.value === phoneNumber)
          .at(-1) ?? null,
    };

    return {
      repository,
      saved,
    };
  }

  function createService(
    repository: OtpChallengeRepository,
    overrides: {
      generateId?: () => string;
      generateCode?: () => string;
      hash?: (challengeId: string, code: string) => string;
    } = {},
  ): CreateOtpChallenge {
    const identifierGenerator: IdentifierGenerator = {
      generate: overrides.generateId ?? (() => "challenge-001"),
    };
    const codeGenerator: OtpCodeGenerator = {
      generate: overrides.generateCode ?? (() => "123456"),
    };
    const codeHasher: OtpCodeHasher = {
      hash: overrides.hash ?? (() => "hashed-otp"),
      verify: () => true,
    };

    return new CreateOtpChallenge(
      repository,
      identifierGenerator,
      codeHasher,
      codeGenerator,
    );
  }

  it("should generate, hash and persist an OTP challenge", async () => {
    const { repository, saved } = createRepository();

    const hashedInputs: {
      challengeId: string;
      code: string;
    }[] = [];

    const service = createService(repository, {
      hash: (challengeId, code) => {
        hashedInputs.push({
          challengeId,
          code,
        });
        return "hashed-otp";
      },
    });

    const result = await service.execute({
      phoneNumber: "0712345678",
      expiresAt: new Date("2026-08-16T19:05:00Z"),
      createdAt: new Date("2026-08-16T19:00:00Z"),
    });

    expect(result).toEqual({
      challengeId: "challenge-001",
      phoneNumber: "254712345678",
      code: "123456",
      expiresAt: new Date("2026-08-16T19:05:00Z"),
    });

    expect(hashedInputs).toEqual([
      {
        challengeId: "challenge-001",
        code: "123456",
      },
    ]);

    expect(saved).toHaveLength(1);
    expect(saved[0]?.id).toBe("challenge-001");
    expect(saved[0]?.phoneNumber.value).toBe("254712345678");
    expect(saved[0]?.codeHash).toBe("hashed-otp");
    expect(saved[0]?.expiresAt).toEqual(new Date("2026-08-16T19:05:00Z"));
    expect(saved[0]?.consumedAt).toBeNull();
  });

  it("should preserve the generated challenge id when hashing the OTP", async () => {
    const { repository } = createRepository();

    let receivedChallengeId: string | undefined;

    const service = createService(repository, {
      generateId: () => "challenge-specific-id",
      generateCode: () => "654321",
      hash: (challengeId) => {
        receivedChallengeId = challengeId;
        return "hashed-otp";
      },
    });

    await service.execute({
      phoneNumber: "0712345678",
      expiresAt: new Date("2026-08-16T19:05:00Z"),
      createdAt: new Date("2026-08-16T19:00:00Z"),
    });

    expect(receivedChallengeId).toBe("challenge-specific-id");
  });

  it("should not persist the plaintext OTP", async () => {
    const { repository, saved } = createRepository();
    const service = createService(repository, {
      generateId: () => "challenge-002",
      hash: () => "hashed-otp-value",
    });

    await service.execute({
      phoneNumber: "0712345678",
      expiresAt: new Date("2026-08-16T19:05:00Z"),
      createdAt: new Date("2026-08-16T19:00:00Z"),
    });

    expect(saved[0]?.codeHash).toBe("hashed-otp-value");
    expect(saved[0]?.codeHash).not.toBe("123456");
  });

  it("should return the generated code for the delivery boundary", async () => {
    const { repository } = createRepository();
    const service = createService(repository, {
      generateId: () => "challenge-003",
      generateCode: () => "987654",
    });

    const result = await service.execute({
      phoneNumber: "0712345678",
      expiresAt: new Date("2026-08-16T19:05:00Z"),
      createdAt: new Date("2026-08-16T19:00:00Z"),
    });

    expect(result.code).toBe("987654");
  });

  it.each([
    ["0712345678", "254712345678"],
    ["+254712345678", "254712345678"],
    ["254712345678", "254712345678"],
    ["712345678", "254712345678"],
    ["00254712345678", "254712345678"],
  ])("should canonicalize %s to %s", async (input, canonical) => {
    const { repository, saved } = createRepository();
    const result = await createService(repository).execute({
      phoneNumber: input,
      expiresAt: new Date("2026-08-16T19:05:00Z"),
      createdAt: new Date("2026-08-16T19:00:00Z"),
    });

    expect(result.phoneNumber).toBe(canonical);
    expect(saved[0]?.phoneNumber.value).toBe(canonical);
  });

  it("should reject malformed input before generating, hashing or persisting", async () => {
    const { repository, saved } = createRepository();
    const calls: string[] = [];
    const service = createService(repository, {
      generateId: () => {
        calls.push("id");
        return "challenge-invalid";
      },
      generateCode: () => {
        calls.push("code");
        return "123456";
      },
      hash: () => {
        calls.push("hash");
        return "hashed";
      },
    });

    await expect(
      service.execute({
        phoneNumber: "not-a-phone",
        expiresAt: new Date("2026-08-16T19:05:00Z"),
        createdAt: new Date("2026-08-16T19:00:00Z"),
      }),
    ).rejects.toMatchObject({
      code: "PHONE_NUMBER_INVALID",
      message: "Phone number must be a valid Kenyan mobile number.",
    });

    expect(calls).toEqual([]);
    expect(saved).toHaveLength(0);
  });
});
