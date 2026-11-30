import { beforeEach, describe, expect, it } from "vitest";

import { OtpChallenge, PhoneNumber } from "@domain";
import { prisma } from "@infrastructure/database/prisma.js";
import { PrismaOtpChallengeRepository } from "@infrastructure/otp/PrismaOtpChallengeRepository.js";

describe("PrismaOtpChallengeRepository", () => {
  const repository = new PrismaOtpChallengeRepository();

  function createChallenge(
    id: string,
    phoneNumber: string,
    codeHash: string,
    expiresAt: Date,
  ): OtpChallenge {
    return OtpChallenge.create({
      id,
      phoneNumber: PhoneNumber.create(phoneNumber),
      codeHash,
      expiresAt,
    });
  }

  beforeEach(async () => {
    await prisma.otpChallenge.deleteMany();
  });

  it("should save and retrieve an OTP challenge by id", async () => {
    const challenge = createChallenge(
      "challenge-prisma-001",
      "254712345678",
      "hash-prisma-001",
      new Date("2026-08-16T12:05:00Z"),
    );

    await repository.save(challenge);

    const result = await repository.findById(challenge.id);

    expect(result).not.toBeNull();
    expect(result?.id).toBe(challenge.id);
    expect(result?.phoneNumber.value).toBe(challenge.phoneNumber.value);
    expect(result?.codeHash).toBe(challenge.codeHash);
    expect(result?.expiresAt).toEqual(challenge.expiresAt);
    expect(result?.consumedAt).toBeNull();
  });

  it("should return null when the challenge does not exist", async () => {
    const result = await repository.findById("missing-challenge");

    expect(result).toBeNull();
  });

  it("should retrieve the latest challenge for a phone number", async () => {
    const olderChallenge = createChallenge(
      "challenge-prisma-002",
      "254712345679",
      "hash-prisma-002",
      new Date("2026-08-16T12:05:00Z"),
    );

    const newerChallenge = createChallenge(
      "challenge-prisma-003",
      "254712345679",
      "hash-prisma-003",
      new Date("2026-08-16T12:10:00Z"),
    );

    await repository.save(olderChallenge);
    await repository.save(newerChallenge);

    const result = await repository.findLatestByPhoneNumber("254712345679");

    expect(result).not.toBeNull();
    expect(result?.id).toBe(newerChallenge.id);
  });

  it("should return null when the phone number has no challenges", async () => {
    const result = await repository.findLatestByPhoneNumber("0799999999");

    expect(result).toBeNull();
  });

  it("should preserve all challenge values through persistence", async () => {
    const challenge = createChallenge(
      "challenge-prisma-004",
      "254723456789",
      "4f8b42e0f1d3b0c6e5a7d8f90123456789abcdef0123456789abcdef01234567",
      new Date("2026-08-16T18:30:00Z"),
    );

    await repository.save(challenge);

    const result = await repository.findById(challenge.id);

    expect(result?.id).toBe(challenge.id);
    expect(result?.phoneNumber.value).toBe(challenge.phoneNumber.value);
    expect(result?.codeHash).toBe(challenge.codeHash);
    expect(result?.expiresAt).toEqual(challenge.expiresAt);
    expect(result?.consumedAt).toBeNull();
  });

  it("should save and retrieve a consumed challenge's consumedAt value", async () => {
    const consumedAt = new Date("2026-08-16T12:03:00Z");

    const challenge = createChallenge(
      "challenge-prisma-005",
      "254712345680",
      "hash-prisma-005",
      new Date("2026-08-16T12:05:00Z"),
    ).consume(consumedAt);

    await repository.save(challenge);

    const result = await repository.findById(challenge.id);

    expect(result).not.toBeNull();
    expect(result?.consumedAt).toEqual(consumedAt);
    expect(result?.phoneNumber.value).toBe(challenge.phoneNumber.value);
  });
});
