import { ErrorCode, ValidationError } from "@shared";

const COUNTRY_CODE = "254";
const NATIONAL_NUMBER_PATTERN = /^[17]\d{8}$/;

export class PhoneNumber {
  private constructor(private readonly digits: string) {}

  static create(input: string): PhoneNumber {
    const national = PhoneNumber.toNationalNumber(input);

    if (national === null) {
      throw new ValidationError(
        ErrorCode.PHONE_NUMBER_INVALID,
        "Phone number must be a valid Kenyan mobile number.",
      );
    }

    return new PhoneNumber(`${COUNTRY_CODE}${national}`);
  }

  // Returns the nine-digit national number, or null when the input is not a
  // Kenyan mobile number. Spaces and hyphens are ignored; international
  // prefixes must include the Kenyan country code.
  private static toNationalNumber(input: string): string | null {
    const compact = input.trim().replace(/[\s-]/g, "");
    const match = /^\+?(\d+)$/.exec(compact);

    if (match === null) {
      return null;
    }

    let digits = match[1] as string;

    if (compact.startsWith("+") && !digits.startsWith(COUNTRY_CODE)) {
      return null;
    }

    if (digits.startsWith("00")) {
      if (!digits.startsWith(`00${COUNTRY_CODE}`)) {
        return null;
      }

      digits = digits.slice(2);
    }

    if (digits.startsWith(COUNTRY_CODE)) {
      digits = digits.slice(COUNTRY_CODE.length);

      // Tolerate the redundant zero in "+2540712345678".
      if (digits.startsWith("0")) {
        digits = digits.slice(1);
      }
    } else if (digits.startsWith("0")) {
      digits = digits.slice(1);
    }

    return NATIONAL_NUMBER_PATTERN.test(digits) ? digits : null;
  }

  get value(): string {
    return this.digits;
  }

  equals(other: PhoneNumber): boolean {
    return this.digits === other.digits;
  }
}
