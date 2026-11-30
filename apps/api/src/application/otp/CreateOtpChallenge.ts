import type { OtpChallengeRepository } from "@application/ports/OtpChallengeRepository.js";
import type { OtpCodeGenerator } from "@application/ports/OtpCodeGenerator.js";
import type { OtpCodeHasher } from "@application/ports/OtpCodeHasher.js";

import { OtpChallenge, PhoneNumber } from "@domain";
import type { IdentifierGenerator } from "@shared";

export interface CreateOtpChallengeCommand {
  phoneNumber: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface CreateOtpChallengeResult {
  challengeId: string;
  phoneNumber: string;
  code: string;
  expiresAt: Date;
}

export interface CreateOtpChallengeUseCase {
  execute(
    command: CreateOtpChallengeCommand,
  ): Promise<CreateOtpChallengeResult>;
}

export class CreateOtpChallenge implements CreateOtpChallengeUseCase {
  constructor(
    private readonly challengeRepository: OtpChallengeRepository,
    private readonly identifierGenerator: IdentifierGenerator,
    private readonly codeHasher: OtpCodeHasher,
    private readonly codeGenerator: OtpCodeGenerator,
  ) {}

  async execute(
    command: CreateOtpChallengeCommand,
  ): Promise<CreateOtpChallengeResult> {
    const phoneNumber = PhoneNumber.create(command.phoneNumber);
    const challengeId = this.identifierGenerator.generate();
    const code = this.codeGenerator.generate();

    const codeHash = this.codeHasher.hash(challengeId, code);

    const challenge = OtpChallenge.create({
      id: challengeId,
      phoneNumber,
      codeHash,
      expiresAt: command.expiresAt,
    });

    await this.challengeRepository.save(challenge);

    return {
      challengeId,
      phoneNumber: phoneNumber.value,
      code,
      expiresAt: command.expiresAt,
    };
  }
}
