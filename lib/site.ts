export function getSiteOrigin(): URL | undefined {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (!siteUrl) {
    return undefined;
  }

  const url = new URL(siteUrl);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTP or HTTPS.");
  }

  return new URL(url.origin);
}

export function buildAuthRedirect(
  siteUrl: string | undefined,
  browserOrigin: string,
  path: "/login" | "/reset-password"
): string {
  let base: URL;

  if (siteUrl?.trim()) {
    const configured = new URL(siteUrl.trim());
    if (configured.protocol !== "http:" && configured.protocol !== "https:") {
      throw new Error("NEXT_PUBLIC_SITE_URL must use HTTP or HTTPS.");
    }
    base = new URL(configured.origin);
  } else {
    const fallback = new URL(browserOrigin);
    if (fallback.protocol !== "http:" && fallback.protocol !== "https:") {
      throw new Error("Browser origin must use HTTP or HTTPS.");
    }
    base = new URL(fallback.origin);
  }

  return new URL(path, base).toString();
}
