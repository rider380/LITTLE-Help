"use client";

import { Turnstile } from "@marsidev/react-turnstile";

type TurnstileCaptchaProps = {
  onToken: (token: string) => void;
};

export default function TurnstileCaptcha({
  onToken,
}: TurnstileCaptchaProps) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  if (!siteKey) {
    return (
      <p className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">
        Security verification is not configured. Please try again later.
      </p>
    );
  }

  return (
    <div className="flex justify-center py-2">
      <Turnstile
        siteKey={siteKey}
        onSuccess={(token) => onToken(token)}
        onExpire={() => onToken("")}
        onError={() => onToken("")}
      />
    </div>
  );
}
