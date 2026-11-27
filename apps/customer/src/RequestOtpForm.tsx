import { useState, type FormEvent } from "react";
import { requestOtp } from "./customerApi.js";

interface RequestOtpFormProps {
  apiBaseUrl: string;
}

export function RequestOtpForm({ apiBaseUrl }: RequestOtpFormProps) {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setSuccess(false);
    setError(null);

    try {
      await requestOtp(apiBaseUrl, phoneNumber);
      setSuccess(true);
    } catch {
      setError("Could not request a code. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="phoneNumber">Phone number</label>

      <input
        id="phoneNumber"
        name="phoneNumber"
        type="tel"
        autoComplete="tel"
        value={phoneNumber}
        onChange={(event) => setPhoneNumber(event.target.value)}
        required
      />

      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Sending..." : "Send code"}
      </button>

      {success && <p role="status">Code requested.</p>}

      {error && <p role="alert">{error}</p>}
    </form>
  );
}
