import type { OtpChallenge as PrismaOtpChallenge } from "@generated/prisma/client.js";

import { OtpChallenge } from "@domain";
import { ErrorCode, ValidationError } from "@shared";

export class OtpChallengeMapper {
  static toDomain(challenge: PrismaOtpChallenge): OtpChallenge {
    try {
      return OtpChallenge.reconstitute({
        id: challenge.id,
        phoneNumber: challenge.phoneNumber,
        codeHash: challenge.codeHash,
        expiresAt: challenge.expiresAt,
        consumedAt: challenge.consumedAt,
      });
    } catch (error) {
      if (
        error instanceof ValidationError &&
        error.code === ErrorCode.PHONE_NUMBER_INVALID
      ) {
        throw new Error(
          "Persisted OTP challenge contains an invalid phone number.",
          { cause: error },
        );
      }

      throw error;
    }
  }

  static toPersistence(challenge: OtpChallenge): {
    id: string;
    phoneNumber: string;
    codeHash: string;
    expiresAt: Date;
    consumedAt: Date | null;
  } {
    return {
      id: challenge.id,
      phoneNumber: challenge.phoneNumber.value,
      codeHash: challenge.codeHash,
      expiresAt: challenge.expiresAt,
      consumedAt: challenge.consumedAt,
    };
  }
}