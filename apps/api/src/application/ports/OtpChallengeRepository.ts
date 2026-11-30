import type { OtpChallenge } from "@domain";

export type { OtpChallenge };

export interface OtpChallengeRepository {
  save(challenge: OtpChallenge): Promise<void>;

  findById(id: string): Promise<OtpChallenge | null>;

  findLatestByPhoneNumber(phoneNumber: string): Promise<OtpChallenge | null>;
}
