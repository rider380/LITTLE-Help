"use client";

import { useState } from "react";
import { Turnstile } from "@marsidev/react-turnstile";

type TurnstileCaptchaProps = {
  onToken: (token: string) => void;
};

export default function TurnstileCaptcha({
  onToken,
}: TurnstileCaptchaProps) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const [statusMessage, setStatusMessage] = useState("");

  if (!siteKey) {
    return (
      <p
        role="alert"
        className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700"
      >
        Security verification is not configured. Please try again later.
      </p>
    );
  }

  return (
    <div className="space-y-2 py-2" aria-label="Security verification">
      <div className="flex justify-center">
        <Turnstile
          siteKey={siteKey}
          onSuccess={(token) => {
            setStatusMessage("");
            onToken(token);
          }}
          onExpire={() => {
            onToken("");
            setStatusMessage(
              "Security verification expired. Please complete the check again."
            );
          }}
          onError={() => {
            onToken("");
            setStatusMessage(
              "Security verification failed to load. Please check your connection and try again."
            );
          }}
          onUnsupported={() => {
            onToken("");
            setStatusMessage(
              "Your browser does not support security verification. Please use an updated browser."
            );
          }}
        />
      </div>

      {statusMessage && (
        <p
          role="alert"
          aria-live="assertive"
          className="rounded-lg bg-amber-50 p-2.5 text-center text-xs text-amber-800"
        >
          {statusMessage}
        </p>
      )}
    </div>
  );
}
