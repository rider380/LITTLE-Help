export function friendlyAuthError(error: unknown, fallback: string): string {
  let rawMessage = "";
  let rawCode = "";

  if (error instanceof Error) {
    rawMessage = error.message;
  } else if (typeof error === "object" && error !== null) {
    if ("message" in error && typeof (error as { message: unknown }).message === "string") {
      rawMessage = (error as { message: string }).message;
    }
    if ("code" in error && typeof (error as { code: unknown }).code === "string") {
      rawCode = (error as { code: string }).code;
    }
  } else {
    return fallback;
  }

  const message = rawMessage.toLowerCase();
  const code = rawCode.toLowerCase();

  if (
    message.includes("supabase configuration is missing") ||
    message.includes("supabase url or publishable key is missing")
  ) {
    return "Authentication service is not configured. Please try again later.";
  }

  if (
    code === "captcha_failed" ||
    message.includes("captcha") ||
    message.includes("captcha_token")
  ) {
    return "Security verification failed or expired. Please complete the verification check and try again.";
  }

  if (message.includes("invalid login credentials")) {
    return "Email or password is incorrect. Check your details and try again.";
  }

  if (message.includes("email not confirmed")) {
    return "Please confirm your email address before signing in.";
  }

  if (
    code === "user_already_exists" ||
    message.includes("user already registered") ||
    message.includes("already exists")
  ) {
    return "Account creation could not be completed with those details.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    message.includes("too many requests") ||
    message.includes("rate limit")
  ) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }

  if (
    code === "weak_password" ||
    message.includes("weak password") ||
    message.includes("password should be")
  ) {
    return "Please choose a stronger password with at least 8 characters, uppercase and lowercase letters, a number, and a symbol.";
  }

  if (
    code === "same_password" ||
    message.includes("different from the old password")
  ) {
    return "Please choose a new password that is different from your current password.";
  }

  if (
    code === "otp_expired" ||
    message.includes("auth session missing") ||
    message.includes("token has expired") ||
    message.includes("invalid or expired") ||
    message.includes("session expired")
  ) {
    return "Your verification link or session has expired. Please request a new link and try again.";
  }

  if (
    code === "signup_disabled" ||
    message.includes("signups not allowed") ||
    message.includes("signup is disabled")
  ) {
    return "New account registration is currently unavailable. Please try again later.";
  }

  if (
    message.includes("failed to fetch") ||
    message.includes("networkerror") ||
    message.includes("fetch failed")
  ) {
    return "Unable to reach the server. Please check your internet connection and try again.";
  }

  return fallback;
}
