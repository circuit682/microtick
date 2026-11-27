import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { RequestOtpForm } from "../src/RequestOtpForm.js";
import { requestOtp } from "../src/customerApi.js";

vi.mock("../src/customerApi.js", () => ({
  requestOtp: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("RequestOtpForm", () => {
  it("requests an OTP using the entered phone number", async () => {
    vi.mocked(requestOtp).mockResolvedValue({
      challengeId: "challenge-123",
      phoneNumber: "+254712345678",
      expiresAt: "2026-10-12T01:00:00.000Z",
    });

    const user = userEvent.setup();

    render(<RequestOtpForm apiBaseUrl="http://localhost:3000" />);

    await user.type(
      screen.getByRole("textbox", { name: /phone number/i }),
      "+254712345678",
    );

    await user.click(screen.getByRole("button", { name: /send code/i }));

    await waitFor(() => {
      expect(requestOtp).toHaveBeenCalledWith(
        "http://localhost:3000",
        "+254712345678",
      );
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      /code requested/i,
    );
  });

  it("shows an error when the OTP request fails", async () => {
    vi.mocked(requestOtp).mockRejectedValue(
      new Error("OTP request failed (503)."),
    );

    const user = userEvent.setup();

    render(<RequestOtpForm apiBaseUrl="http://localhost:3000" />);

    await user.type(
      screen.getByRole("textbox", { name: /phone number/i }),
      "+254712345678",
    );

    await user.click(screen.getByRole("button", { name: /send code/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not request a code/i,
    );
  });

  it("disables the submit button while the request is pending", async () => {
    let resolveRequest!: (value: {
      challengeId: string;
      phoneNumber: string;
      expiresAt: string;
    }) => void;

    vi.mocked(requestOtp).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );

    const user = userEvent.setup();

    render(<RequestOtpForm apiBaseUrl="http://localhost:3000" />);

    await user.type(
      screen.getByRole("textbox", { name: /phone number/i }),
      "+254712345678",
    );

    await user.click(screen.getByRole("button", { name: /send code/i }));

    expect(screen.getByRole("button", { name: /sending/i })).toBeDisabled();

    resolveRequest({
      challengeId: "challenge-123",
      phoneNumber: "+254712345678",
      expiresAt: "2026-10-12T01:00:00.000Z",
    });

    await screen.findByRole("status");
  });
});
