export type AuthSubmissionOutcome =
  | { status: "success"; message: string }
  | { status: "error"; message: string };

export async function runAuthSubmission(
  request: () => Promise<{ error: unknown | null }>,
  successMessage: string,
  fallbackError: string,
  formatError: (error: unknown, fallback: string) => string
): Promise<AuthSubmissionOutcome> {
  try {
    const { error } = await request();

    if (error) {
      return {
        status: "error",
        message: formatError(error, fallbackError),
      };
    }

    return { status: "success", message: successMessage };
  } catch (error) {
    return {
      status: "error",
      message: formatError(error, fallbackError),
    };
  }
}
