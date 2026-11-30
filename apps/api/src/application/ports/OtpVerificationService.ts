import type { PhoneNumber } from "@domain";

export interface OtpVerificationService {
  verify(phoneNumber: PhoneNumber, code: string): Promise<boolean>;
}