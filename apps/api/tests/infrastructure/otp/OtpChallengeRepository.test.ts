import { describe, expect, it } from "vitest";

import { OtpChallenge, PhoneNumber } from "@domain";
import type { OtpChallengeRepository } from "@application/ports/OtpChallengeRepository.js";

import { InMemoryOtpChallengeRepository } from "../../doubles/otp/InMemoryOtpChallengeRepository.js";

describe("OtpChallengeRepository", () => {
  function createChallenge(
    id: string,
    phoneNumber: string,
    expiresAt: Date,
    codeHash = "stored-hash",
  ): OtpChallenge {
    return OtpChallenge.create({
      id,
      phoneNumber: PhoneNumber.create(phoneNumber),
      codeHash,
      expiresAt,
    });
  }

  function createRepository(): OtpChallengeRepository {
    return new InMemoryOtpChallengeRepository();
  }

  it("should save and retrieve an OTP challenge by id", async () => {
    const repository = createRepository();

    const challenge = createChallenge(
      "challenge-001",
      "254712345678",
      new Date("2026-08-16T12:05:00Z"),
      "hash-001",
    );

    await repository.save(challenge);

    const result = await repository.findById(challenge.id);

    expect(result?.id).toBe(challenge.id);
    expect(result?.phoneNumber.equals(challenge.phoneNumber)).toBe(true);
    expect(result?.codeHash).toBe(challenge.codeHash);
    expect(result?.expiresAt).toEqual(challenge.expiresAt);
    expect(result?.consumedAt).toBeNull();
  });

  it("should return null when the challenge does not exist", async () => {
    const repository = createRepository();

    const result = await repository.findById("missing-challenge");

    expect(result).toBeNull();
  });

  it("should retrieve the latest challenge for a phone number", async () => {
    const repository = createRepository();

    const olderChallenge = createChallenge(
      "challenge-001",
      "254712345678",
      new Date("2026-08-16T12:05:00Z"),
      "hash-001",
    );

    const newerChallenge = createChallenge(
      "challenge-002",
      "254712345678",
      new Date("2026-08-16T12:10:00Z"),
      "hash-002",
    );

    await repository.save(olderChallenge);
    await repository.save(newerChallenge);

    const result = await repository.findLatestByPhoneNumber("254712345678");

    expect(result?.id).toBe(newerChallenge.id);
  });

  it("should return null when the phone number has no challenges", async () => {
    const repository = createRepository();

    const result = await repository.findLatestByPhoneNumber("0712345678");

    expect(result).toBeNull();
  });

  it("should not overwrite a different challenge when saving another challenge", async () => {
    const repository = createRepository();

    const first = createChallenge(
      "challenge-001",
      "254712345678",
      new Date("2026-08-16T12:05:00Z"),
      "hash-001",
    );

    const second = createChallenge(
      "challenge-002",
      "254712345678",
      new Date("2026-08-16T12:10:00Z"),
      "hash-002",
    );

    await repository.save(first);
    await repository.save(second);

    expect((await repository.findById(first.id))?.id).toBe(first.id);
    expect((await repository.findById(second.id))?.id).toBe(second.id);
  });
});
