import { ErrorCode, ValidationError } from "@shared";
import { PhoneNumber } from "../PhoneNumber/index.js";

const INVALID_PHONE_NUMBER_MESSAGE = "Customer phone number cannot be empty.";

export interface CustomerProps {
  id: string;
  phoneNumber: string;
}

export class Customer {
  private constructor(private readonly props: CustomerProps) {}

  static create(props: CustomerProps): Customer {
    const id = props.id.trim();

    if (id.length === 0) {
      throw new ValidationError(
        ErrorCode.CUSTOMER_INVALID_ID,
        "Customer id cannot be empty.",
      );
    }

    return new Customer({
      id,
      phoneNumber: Customer.toCanonicalPhoneNumber(props.phoneNumber),
    });
  }

  static reconstitute(props: CustomerProps): Customer {
    const phoneNumber = Customer.toCanonicalPhoneNumber(props.phoneNumber);

    if (phoneNumber !== props.phoneNumber) {
      throw new ValidationError(
        ErrorCode.CUSTOMER_INVALID_PHONE_NUMBER,
        INVALID_PHONE_NUMBER_MESSAGE,
      );
    }

    return new Customer(props);
  }

  private static toCanonicalPhoneNumber(phoneNumber: string): string {
    try {
      return PhoneNumber.create(phoneNumber).value;
    } catch (error) {
      if (
        error instanceof ValidationError &&
        error.code === ErrorCode.PHONE_NUMBER_INVALID
      ) {
        throw new ValidationError(
          ErrorCode.CUSTOMER_INVALID_PHONE_NUMBER,
          INVALID_PHONE_NUMBER_MESSAGE,
        );
      }

      throw error;
    }
  }

  get id(): string {
    return this.props.id;
  }

  get phoneNumber(): string {
    return this.props.phoneNumber;
  }
}
