import { describe, expect, it, vi } from "vitest";

import type { OtpChallengeRepository } from "@application/ports/OtpChallengeRepository.js";
import type { OtpCodeHasher } from "@application/ports/OtpCodeHasher.js";
import { VerifyOtpCode } from "@application/otp/VerifyOtpCode.js";
import { OtpChallenge, PhoneNumber } from "@domain";

describe("VerifyOtpCode", () => {
  function createChallenge(
    id: string,
    phoneNumber: string,
    expiresAt: Date,
    consumedAt: Date | null = null,
  ): OtpChallenge {
    const challenge = OtpChallenge.create({
      id,
      phoneNumber: PhoneNumber.create(phoneNumber),
      codeHash: "stored-hash",
      expiresAt,
    });

    return consumedAt ? challenge.consume(consumedAt) : challenge;
  }

  function createRepository(
    challenge: OtpChallenge | null,
  ): OtpChallengeRepository & { save: ReturnType<typeof vi.fn> } {
    return {
      save: vi.fn(async () => {}),
      findById: async () => challenge,
      findLatestByPhoneNumber: async () => challenge,
    };
  }

  function createHasher(valid: boolean): OtpCodeHasher {
    return {
      hash: () => "unused-hash",
      verify: () => valid,
    };
  }

  it("should verify a valid OTP code", async () => {
    const challenge = createChallenge(
      "challenge-001",
      "254712345678",
      new Date("2026-08-16T19:00:00Z"),
    );

    const service = new VerifyOtpCode(
      createRepository(challenge),
      createHasher(true),
    );

    const result = await service.execute({
      challengeId: challenge.id,
      phoneNumber: PhoneNumber.create("0712345678"),
      code: "123456",
      now: new Date("2026-08-16T18:55:00Z"),
    });

    expect(result).toBe(true);
  });

  it("should reject an OTP challenge that does not exist", async () => {
    const service = new VerifyOtpCode(
      createRepository(null),
      createHasher(true),
    );

    const result = await service.execute({
      challengeId: "missing-challenge",
      phoneNumber: PhoneNumber.create("0712345678"),
      code: "123456",
      now: new Date("2026-08-16T18:55:00Z"),
    });

    expect(result).toBe(false);
  });

  it("should reject an expired OTP challenge", async () => {
    const challenge = createChallenge(
      "challenge-002",
      "254712345678",
      new Date("2026-08-16T18:50:00Z"),
    );

    const service = new VerifyOtpCode(
      createRepository(challenge),
      createHasher(true),
    );

    const result = await service.execute({
      challengeId: challenge.id,
      phoneNumber: challenge.phoneNumber,
      code: "123456",
      now: new Date("2026-08-16T18:55:00Z"),
    });

    expect(result).toBe(false);
  });

  it("should reject a challenge when the phone number does not match", async () => {
    const challenge = createChallenge(
      "challenge-003",
      "254712345678",
      new Date("2026-08-16T19:00:00Z"),
    );

    const service = new VerifyOtpCode(
      createRepository(challenge),
      createHasher(true),
    );

    const result = await service.execute({
      challengeId: challenge.id,
      phoneNumber: PhoneNumber.create("0799999999"),
      code: "123456",
      now: new Date("2026-08-16T18:55:00Z"),
    });

    expect(result).toBe(false);
  });

  it("should reject an incorrect OTP code", async () => {
    const challenge = createChallenge(
      "challenge-004",
      "254712345678",
      new Date("2026-08-16T19:00:00Z"),
    );

    const service = new VerifyOtpCode(
      createRepository(challenge),
      createHasher(false),
    );

    const result = await service.execute({
      challengeId: challenge.id,
      phoneNumber: challenge.phoneNumber,
      code: "wrong-code",
      now: new Date("2026-08-16T18:55:00Z"),
    });

    expect(result).toBe(false);
  });

  it("should reject the code exactly at the challenge expiration time", async () => {
    const challenge = createChallenge(
      "challenge-005",
      "254712345678",
      new Date("2026-08-16T19:00:00Z"),
    );

    const service = new VerifyOtpCode(
      createRepository(challenge),
      createHasher(true),
    );

    const result = await service.execute({
      challengeId: challenge.id,
      phoneNumber: challenge.phoneNumber,
      code: "123456",
      now: new Date("2026-08-16T19:00:00Z"),
    });

    expect(result).toBe(false);
  });

  it("should reject a challenge that has already been consumed, even with the correct code", async () => {
    const challenge = createChallenge(
      "challenge-006",
      "254712345678",
      new Date("2026-08-16T19:00:00Z"),
      new Date("2026-08-16T18:50:00Z"),
    );

    const repository = createRepository(challenge);

    const service = new VerifyOtpCode(repository, createHasher(true));

    const result = await service.execute({
      challengeId: challenge.id,
      phoneNumber: challenge.phoneNumber,
      code: "123456",
      now: new Date("2026-08-16T18:55:00Z"),
    });

    expect(result).toBe(false);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it("should mark the challenge as consumed after a successful verification", async () => {
    const challenge = createChallenge(
      "challenge-007",
      "254712345678",
      new Date("2026-08-16T19:00:00Z"),
    );

    const repository = createRepository(challenge);

    const service = new VerifyOtpCode(repository, createHasher(true));

    const now = new Date("2026-08-16T18:55:00Z");

    const result = await service.execute({
      challengeId: challenge.id,
      phoneNumber: challenge.phoneNumber,
      code: "123456",
      now,
    });

    expect(result).toBe(true);
    const savedChallenge = repository.save.mock.calls[0]?.[0] as OtpChallenge;
    expect(savedChallenge?.consumedAt).toEqual(now);
    expect(savedChallenge?.phoneNumber.equals(challenge.phoneNumber)).toBe(true);
    expect(savedChallenge?.codeHash).toBe(challenge.codeHash);
    expect(savedChallenge?.expiresAt).toEqual(challenge.expiresAt);
    expect(challenge.consumedAt).toBeNull();
  });
});
