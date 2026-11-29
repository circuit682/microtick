import { describe, expect, it } from "vitest";

import { PhoneNumber } from "@domain";
import { ErrorCode, ValidationError } from "@shared";

const INVALID_MESSAGE = "Phone number must be a valid Kenyan mobile number.";

describe("PhoneNumber", () => {
  describe("create", () => {
    it.each([
      ["0712345678", "a local number with a leading zero"],
      ["712345678", "nine digits with no prefix"],
      ["254712345678", "an international number without a plus"],
      ["+254712345678", "an international number with a plus"],
      ["00254712345678", "an international number with a 00 prefix"],
      ["+2540712345678", "a redundant zero after the country code"],
      ["2540712345678", "a redundant zero without a plus"],
      ["0712 345 678", "spaces"],
      ["0712-345-678", "hyphens"],
      ["+254 712 345 678", "spaces in an international number"],
      ["  0712345678  ", "surrounding whitespace"],
    ])("normalizes %j (%s)", (input) => {
      expect(PhoneNumber.create(input).value).toBe("254712345678");
    });

    it.each([["0112345678"], ["112345678"], ["+254112345678"]])(
      "accepts the 01 number range: %j",
      (input) => {
        expect(PhoneNumber.create(input).value).toBe("254112345678");
      },
    );

    it.each([
      ["", "an empty string"],
      ["   ", "only whitespace"],
      ["abc", "letters"],
      ["07123x5678", "a letter inside the number"],
      ["07123", "too few digits"],
      ["07123456789", "too many digits"],
      ["254712345678901", "too many digits with the country code"],
      ["+255712345678", "another country's code"],
      ["0812345678", "a number outside the mobile ranges"],
      ["0212345678", "a landline-style number"],
      ["0254712345678", "a leading zero before the country code"],
      ["254+712345678", "a plus sign in the middle"],
      ["++254712345678", "a doubled plus sign"],
      ["+712345678", "a plus sign without the Kenyan country code"],
      ["+0712345678", "a plus sign before a local number"],
      ["00712345678", "a 00 prefix without the Kenyan country code"],
      ["+00254712345678", "combined plus and 00 prefixes"],
    ])("rejects %j (%s)", (input) => {
      expect(() => PhoneNumber.create(input)).toThrow(INVALID_MESSAGE);

      let error: unknown;
      try {
        PhoneNumber.create(input);
      } catch (caught) {
        error = caught;
      }

      expect(error).toBeInstanceOf(ValidationError);
      expect(error).toHaveProperty("code", ErrorCode.PHONE_NUMBER_INVALID);
      expect(error).toHaveProperty("message", INVALID_MESSAGE);
    });
  });

  describe("equals", () => {
    it("treats different formats of the same number as equal", () => {
      expect(
        PhoneNumber.create("0712345678").equals(
          PhoneNumber.create("+254 712 345 678"),
        ),
      ).toBe(true);
    });

    it("treats different numbers as different", () => {
      expect(
        PhoneNumber.create("0712345678").equals(
          PhoneNumber.create("0712345679"),
        ),
      ).toBe(false);
    });
  });
});
