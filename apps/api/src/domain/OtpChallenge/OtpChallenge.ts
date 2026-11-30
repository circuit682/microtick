import { PhoneNumber } from "../PhoneNumber/index.js";
import { ErrorCode, ValidationError } from "@shared";

export interface OtpChallengeProps {
  id: string;
  phoneNumber: PhoneNumber;
  codeHash: string;
  expiresAt: Date;
}

export interface ReconstitutedOtpChallengeProps {
  id: string;
  phoneNumber: string;
  codeHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
}

export class OtpChallenge {
  private constructor(
    private readonly props: {
      id: string;
      phoneNumber: PhoneNumber;
      codeHash: string;
      expiresAt: Date;
      consumedAt: Date | null;
    },
  ) {}

  static create(props: OtpChallengeProps): OtpChallenge {
    return new OtpChallenge({
      ...props,
      expiresAt: new Date(props.expiresAt),
      consumedAt: null,
    });
  }

  static reconstitute(props: ReconstitutedOtpChallengeProps): OtpChallenge {
    const phoneNumber = PhoneNumber.create(props.phoneNumber);

    if (phoneNumber.value !== props.phoneNumber) {
      throw new ValidationError(
        ErrorCode.PHONE_NUMBER_INVALID,
        "Persisted OTP challenge phone number must be canonical.",
      );
    }

    return new OtpChallenge({
      id: props.id,
      phoneNumber,
      codeHash: props.codeHash,
      expiresAt: new Date(props.expiresAt),
      consumedAt: props.consumedAt ? new Date(props.consumedAt) : null,
    });
  }

  consume(now: Date): OtpChallenge {
    return new OtpChallenge({
      ...this.props,
      consumedAt: new Date(now),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get phoneNumber(): PhoneNumber {
    return this.props.phoneNumber;
  }

  get codeHash(): string {
    return this.props.codeHash;
  }

  get expiresAt(): Date {
    return new Date(this.props.expiresAt);
  }

  get consumedAt(): Date | null {
    return this.props.consumedAt ? new Date(this.props.consumedAt) : null;
  }
}
