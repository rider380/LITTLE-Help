export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof (error as { message: unknown }).message === "string"
  ) {
    return (error as { message: string }).message;
  }

  return "";
}

export function getErrorCode(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }

  return "";
}

export function isDuplicateError(error: unknown): boolean {
  const code = getErrorCode(error);
  const message = getErrorMessage(error).toLowerCase();
  return code === "23505" || message.includes("duplicate key");
}

export function friendlyDataError(error: unknown, fallback: string): string {
  const code = getErrorCode(error);
  const message = getErrorMessage(error).toLowerCase();

  if (
    message.includes("supabase configuration is missing") ||
    message.includes("supabase url or publishable key is missing")
  ) {
    return "Service configuration is incomplete. Please try again later.";
  }

  if (
    message.includes("failed to fetch") ||
    message.includes("networkerror") ||
    message.includes("fetch failed")
  ) {
    return "Unable to reach the server. Please check your internet connection and try again.";
  }

  if (code === "42501" || message.includes("permission denied") || message.includes("row-level security")) {
    return "You do not have permission to perform this action.";
  }

  if (code === "23505" || message.includes("duplicate key")) {
    return "This record already exists.";
  }

  if (code === "22P02") {
    return "The submitted details are invalid.";
  }

  if (code === "PGRST116") {
    return "The requested record could not be found.";
  }

  if (
    message.includes("jwt expired") ||
    message.includes("auth session missing") ||
    message.includes("invalid jwt")
  ) {
    return "Your session has expired. Please log in again.";
  }

  return fallback;
}
