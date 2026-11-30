import { describe, expect, it } from "vitest";

import { OtpChallenge, PhoneNumber } from "@domain";

const expiresAt = new Date("2026-08-16T12:05:00Z");
const consumedAt = new Date("2026-08-16T12:03:00Z");

function createChallenge() {
  return OtpChallenge.create({
    id: "challenge-001",
    phoneNumber: PhoneNumber.create("0712345678"),
    codeHash: "stored-hash",
    expiresAt,
  });
}

describe("OtpChallenge", () => {
  it("should create a challenge with a validated canonical phone number", () => {
    const challenge = createChallenge();

    expect(challenge.id).toBe("challenge-001");
    expect(challenge.phoneNumber).toEqual(PhoneNumber.create("254712345678"));
    expect(challenge.phoneNumber.value).toBe("254712345678");
    expect(challenge.codeHash).toBe("stored-hash");
    expect(challenge.expiresAt).toEqual(expiresAt);
    expect(challenge.consumedAt).toBeNull();
  });

  it("should not allow creation properties to set the consumed timestamp", () => {
    const challenge = OtpChallenge.create({
      id: "challenge-new",
      phoneNumber: PhoneNumber.create("254712345678"),
      codeHash: "stored-hash",
      expiresAt,
      // @ts-expect-error consumedAt is persistence state, not creation input.
      consumedAt,
    });

    expect(challenge.consumedAt).toBeNull();
  });

  it("should reconstitute a canonical persisted challenge", () => {
    const challenge = OtpChallenge.reconstitute({
      id: "challenge-002",
      phoneNumber: "254712345678",
      codeHash: "stored-hash",
      expiresAt,
      consumedAt: null,
    });

    expect(challenge.phoneNumber.value).toBe("254712345678");
    expect(challenge.consumedAt).toBeNull();
  });

  it("should preserve a persisted consumption timestamp", () => {
    const challenge = OtpChallenge.reconstitute({
      id: "challenge-003",
      phoneNumber: "254712345678",
      codeHash: "stored-hash",
      expiresAt,
      consumedAt,
    });

    expect(challenge.consumedAt).toEqual(consumedAt);
  });

  it.each([
    ["0712345678", "a local-format number"],
    ["+254712345678", "a plus-prefixed number"],
    [" 254712345678 ", "a whitespace-padded number"],
    ["not-a-phone", "a structurally invalid number"],
  ])("should reject %s persisted phone number (%s)", (phoneNumber) => {
    expect(() =>
      OtpChallenge.reconstitute({
        id: "challenge-corrupt",
        phoneNumber,
        codeHash: "stored-hash",
        expiresAt,
        consumedAt: null,
      }),
    ).toThrow();
  });

  it("should consume immutably while preserving other challenge properties", () => {
    const challenge = createChallenge();
    const consumed = challenge.consume(consumedAt);

    expect(consumed).not.toBe(challenge);
    expect(consumed.consumedAt).toEqual(consumedAt);
    expect(challenge.consumedAt).toBeNull();
    expect(consumed.id).toBe(challenge.id);
    expect(consumed.phoneNumber).toEqual(challenge.phoneNumber);
    expect(consumed.codeHash).toBe(challenge.codeHash);
    expect(consumed.expiresAt).toEqual(challenge.expiresAt);
  });

  it("should protect its dates from external mutation", () => {
    const inputExpiry = new Date(expiresAt);
    const inputConsumption = new Date(consumedAt);
    const challenge = OtpChallenge.reconstitute({
      id: "challenge-004",
      phoneNumber: "254712345678",
      codeHash: "stored-hash",
      expiresAt: inputExpiry,
      consumedAt: inputConsumption,
    });

    inputExpiry.setFullYear(2030);
    inputConsumption.setFullYear(2030);
    challenge.expiresAt.setFullYear(2040);
    challenge.consumedAt?.setFullYear(2040);

    expect(challenge.expiresAt).toEqual(expiresAt);
    expect(challenge.consumedAt).toEqual(consumedAt);
  });
});
