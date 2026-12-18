export function friendlyAuthError(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) {
    return fallback;
  }

  const message = error.message.toLowerCase();

  if (message.includes("invalid login credentials")) {
    return "Email or password is incorrect. Check your details and try again.";
  }

  if (message.includes("email not confirmed")) {
    return "Please confirm your email address before signing in.";
  }

  if (message.includes("user already registered")) {
    return "Account creation could not be completed with those details.";
  }

  if (message.includes("too many requests") || message.includes("rate limit")) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }

  return fallback;
}
