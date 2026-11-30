import { describe, expect, it } from "vitest";

import { OtpChallenge, PhoneNumber } from "@domain";
import { ValidationError } from "@shared";

import { OtpChallengeMapper } from "@infrastructure/otp/OtpChallengeMapper.js";

describe("OtpChallengeMapper", () => {
  it("should map an unconsumed OTP challenge to persistence", () => {
    const challenge = OtpChallenge.create({
      id: "challenge-001",
      phoneNumber: PhoneNumber.create("0712345678"),
      codeHash: "hash-001",
      expiresAt: new Date("2026-08-16T12:05:00Z"),
    });

    expect(OtpChallengeMapper.toPersistence(challenge)).toEqual({
      id: challenge.id,
      phoneNumber: "254712345678",
      codeHash: challenge.codeHash,
      expiresAt: challenge.expiresAt,
      consumedAt: null,
    });
  });

  it("should map a consumed OTP challenge to persistence", () => {
    const consumedAt = new Date("2026-08-16T12:03:00Z");

    const challenge = OtpChallenge.create({
      id: "challenge-002",
      phoneNumber: PhoneNumber.create("0712345678"),
      codeHash: "hash-002",
      expiresAt: new Date("2026-08-16T12:05:00Z"),
    }).consume(consumedAt);

    expect(OtpChallengeMapper.toPersistence(challenge)).toEqual({
      id: challenge.id,
      phoneNumber: "254712345678",
      codeHash: challenge.codeHash,
      expiresAt: challenge.expiresAt,
      consumedAt,
    });
  });

  it("should map an unconsumed OTP challenge from persistence", () => {
    const persistence = {
      id: "challenge-001",
      phoneNumber: "254712345678",
      codeHash: "hash-001",
      expiresAt: new Date("2026-08-16T12:05:00Z"),
      consumedAt: null,
    };

    const challenge = OtpChallengeMapper.toDomain(persistence);
    expect(challenge.id).toBe(persistence.id);
    expect(challenge.phoneNumber.value).toBe(persistence.phoneNumber);
    expect(challenge.codeHash).toBe(persistence.codeHash);
    expect(challenge.expiresAt).toEqual(persistence.expiresAt);
    expect(challenge.consumedAt).toBeNull();
  });

  it("should map a consumed OTP challenge from persistence", () => {
    const consumedAt = new Date("2026-08-16T12:03:00Z");

    const persistence = {
      id: "challenge-002",
      phoneNumber: "254712345678",
      codeHash: "hash-002",
      expiresAt: new Date("2026-08-16T12:05:00Z"),
      consumedAt,
    };

    const challenge = OtpChallengeMapper.toDomain(persistence);
    expect(challenge.id).toBe(persistence.id);
    expect(challenge.phoneNumber.value).toBe(persistence.phoneNumber);
    expect(challenge.codeHash).toBe(persistence.codeHash);
    expect(challenge.expiresAt).toEqual(persistence.expiresAt);
    expect(challenge.consumedAt).toEqual(consumedAt);
  });

  it("should reject corrupt persisted phones as an internal error without phone data", () => {
    const corruptPhone = "0712345678";

    expect(() =>
      OtpChallengeMapper.toDomain({
        id: "challenge-corrupt",
        phoneNumber: corruptPhone,
        codeHash: "must-not-leak",
        expiresAt: new Date("2026-08-16T12:05:00Z"),
        consumedAt: null,
      }),
    ).toThrowError(
      expect.objectContaining({
        name: "Error",
        message: "Persisted OTP challenge contains an invalid phone number.",
      }),
    );

    try {
      OtpChallengeMapper.toDomain({
        id: "challenge-corrupt",
        phoneNumber: corruptPhone,
        codeHash: "must-not-leak",
        expiresAt: new Date("2026-08-16T12:05:00Z"),
        consumedAt: null,
      });
    } catch (error) {
      expect(error).not.toBeInstanceOf(ValidationError);
      expect(error).toHaveProperty("cause");
      expect(String(error)).not.toContain(corruptPhone);
      expect(String(error)).not.toContain("must-not-leak");
    }
  });
});
