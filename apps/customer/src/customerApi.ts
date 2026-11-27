export interface OtpChallenge {
  challengeId: string;
  phoneNumber: string;
  expiresAt: string;
}

export async function requestOtp(
  apiBaseUrl: string,
  phoneNumber: string,
): Promise<OtpChallenge> {
  const response = await fetch(
    `${apiBaseUrl.replace(/\/+$/, "")}/otp/challenge`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ phoneNumber }),
    },
  );

  if (!response.ok) {
    throw new Error(`OTP request failed (${response.status}).`);
  }

  return response.json() as Promise<OtpChallenge>;
}
