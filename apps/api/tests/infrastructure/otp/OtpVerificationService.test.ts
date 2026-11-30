import { describe, expect, it } from "vitest";

import type { OtpChallengeRepository } from "@application/ports/OtpChallengeRepository.js";
import { VerifyOtpCode } from "@application/otp/VerifyOtpCode.js";
import type { OtpCodeHasher } from "@application/ports/OtpCodeHasher.js";
import { OtpChallenge, PhoneNumber } from "@domain";

import { OtpVerificationService } from "@infrastructure/otp/OtpVerificationService.js";

describe("OtpVerificationService", () => {
  function createRepository(
    challenge: OtpChallenge | null,
    onLookup: (phoneNumber: string) => void = () => {},
  ): OtpChallengeRepository {
    return {
      save: async () => {},
      findById: async () => challenge,
      findLatestByPhoneNumber: async (phoneNumber) => {
        onLookup(phoneNumber);
        return challenge;
      },
    };
  }

  function createHasher(valid: boolean): OtpCodeHasher {
    return {
      hash: () => "unused-hash",
      verify: () => valid,
    };
  }

  it("should verify the latest OTP challenge for the phone number", async () => {
    const challenge = OtpChallenge.create({
      id: "challenge-001",
      phoneNumber: PhoneNumber.create("0712345678"),
      codeHash: "stored-hash",
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    let lookedUpPhone: string | undefined;

    const repository = createRepository(challenge, (phoneNumber) => {
      lookedUpPhone = phoneNumber;
    });
    const verifyOtpCode = new VerifyOtpCode(repository, createHasher(true));

    const service = new OtpVerificationService(repository, verifyOtpCode);

    const result = await service.verify(
      PhoneNumber.create("+254712345678"),
      "123456",
    );

    expect(result).toBe(true);
    expect(lookedUpPhone).toBe("254712345678");
  });

  it("should return false when no OTP challenge exists", async () => {
    const repository = createRepository(null);

    const verifyOtpCode = new VerifyOtpCode(repository, createHasher(true));

    const service = new OtpVerificationService(repository, verifyOtpCode);

    const result = await service.verify(
      PhoneNumber.create("0712345678"),
      "123456",
    );

    expect(result).toBe(false);
  });

  it("should return false when the OTP code is invalid", async () => {
    const challenge = OtpChallenge.create({
      id: "challenge-002",
      phoneNumber: PhoneNumber.create("0712345678"),
      codeHash: "stored-hash",
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    const repository = createRepository(challenge);

    const verifyOtpCode = new VerifyOtpCode(repository, createHasher(false));

    const service = new OtpVerificationService(repository, verifyOtpCode);

    const result = await service.verify(
      PhoneNumber.create("0712345678"),
      "wrong-code",
    );

    expect(result).toBe(false);
  });

  it("should reject an expired OTP challenge", async () => {
    const challenge = OtpChallenge.create({
      id: "challenge-003",
      phoneNumber: PhoneNumber.create("0712345678"),
      codeHash: "stored-hash",
      expiresAt: new Date(Date.now() - 1),
    });

    const repository = createRepository(challenge);

    const verifyOtpCode = new VerifyOtpCode(repository, createHasher(true));

    const service = new OtpVerificationService(repository, verifyOtpCode);

    const result = await service.verify(
      PhoneNumber.create("0712345678"),
      "123456",
    );

    expect(result).toBe(false);
  });
});
