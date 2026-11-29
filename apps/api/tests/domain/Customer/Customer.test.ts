import { describe, expect, it } from "vitest";

import { Customer } from "@domain";
import { ErrorCode, ValidationError } from "@shared";

const INVALID_PHONE_MESSAGE = "Customer phone number cannot be empty.";

function expectInvalidCustomerPhoneNumber(action: () => unknown): void {
  let error: unknown;

  try {
    action();
  } catch (caught) {
    error = caught;
  }

  expect(error).toBeInstanceOf(ValidationError);
  expect(error).toHaveProperty(
    "code",
    ErrorCode.CUSTOMER_INVALID_PHONE_NUMBER,
  );
  expect(error).toHaveProperty("message", INVALID_PHONE_MESSAGE);
}

describe("Customer", () => {
  describe("create", () => {
    it.each([
      ["0712345678", "254712345678", "a local number"],
      ["712345678", "254712345678", "a national number"],
      ["+254712345678", "254712345678", "an international number with plus"],
      ["254712345678", "254712345678", "a canonical number"],
      ["00254712345678", "254712345678", "an international 00 prefix"],
      ["0712 345 678", "254712345678", "a number with spaces"],
      ["0112345678", "254112345678", "an 01-range number"],
    ])("should normalize %s (%s)", (input, canonical) => {
      const customer = Customer.create({
        id: "customer-001",
        phoneNumber: input,
      });

      expect(customer.id).toBe("customer-001");
      expect(customer.phoneNumber).toBe(canonical);
    });

    it("should reject an empty id", () => {
      expect(() =>
        Customer.create({
          id: "",
          phoneNumber: "0712345678",
        }),
      ).toThrow(
        new ValidationError(
          ErrorCode.CUSTOMER_INVALID_ID,
          "Customer id cannot be empty.",
        ),
      );
    });

    it.each([
      ["", "an empty number"],
      ["   ", "a whitespace-only number"],
      ["abc", "letters"],
      ["+0712345678", "a malformed international prefix"],
    ])("should reject %s (%s) with the Customer phone error", (phoneNumber) => {
      expectInvalidCustomerPhoneNumber(() =>
        Customer.create({
          id: "customer-001",
          phoneNumber,
        }),
      );
    });

    it("should trim the id and normalize the phone number", () => {
      const customer = Customer.create({
        id: "  customer-001  ",
        phoneNumber: " 0712345678 ",
      });

      expect(customer.id).toBe("customer-001");
      expect(customer.phoneNumber).toBe("254712345678");
    });
  });

  describe("reconstitute", () => {
    it("should reconstitute a canonical persisted customer unchanged", () => {
      const customer = Customer.reconstitute({
        id: "customer-001",
        phoneNumber: "254712345678",
      });

      expect(customer.id).toBe("customer-001");
      expect(customer.phoneNumber).toBe("254712345678");
    });

    it.each([
      ["0712345678", "a local number"],
      ["+254712345678", "a plus-prefixed number"],
      [" 254712345678 ", "a number with surrounding whitespace"],
      ["abc", "an invalid number"],
    ])("should reject noncanonical persisted input %s (%s)", (phoneNumber) => {
      expectInvalidCustomerPhoneNumber(() =>
        Customer.reconstitute({
          id: "customer-001",
          phoneNumber,
        }),
      );
    });
  });
});
