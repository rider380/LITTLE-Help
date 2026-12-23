export type SecurityHeader = {
  key: string;
  value: string;
};

function getSupabaseOrigins(supabaseUrl: string | undefined): {
  httpOrigins: string[];
  wsOrigins: string[];
} {
  const httpOrigins = ["https://*.supabase.co"];
  const wsOrigins = ["wss://*.supabase.co"];

  const trimmed = supabaseUrl?.trim();
  if (!trimmed) {
    return { httpOrigins, wsOrigins };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      if (!httpOrigins.includes(parsed.origin)) {
        httpOrigins.push(parsed.origin);
      }
      const wsProtocol = parsed.protocol === "https:" ? "wss:" : "ws:";
      const wsOrigin = `${wsProtocol}//${parsed.host}`;
      if (!wsOrigins.includes(wsOrigin)) {
        wsOrigins.push(wsOrigin);
      }
    }
  } catch {
    // Ignore invalid URL here; lib/supabase.ts rejects it at runtime.
  }

  return { httpOrigins, wsOrigins };
}

export function buildContentSecurityPolicy(
  supabaseUrl?: string,
  options?: { isDev?: boolean }
): string {
  const { httpOrigins, wsOrigins } = getSupabaseOrigins(supabaseUrl);
  const isDev = options?.isDev ?? false;

  const connectSrc = [
    "'self'",
    "https://challenges.cloudflare.com",
    ...httpOrigins,
    ...wsOrigins,
  ].join(" ");

  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    "https://challenges.cloudflare.com",
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(" ");

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "frame-src https://challenges.cloudflare.com",
    `connect-src ${connectSrc}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (!isDev) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

export function buildSecurityHeaders(
  supabaseUrl?: string,
  options?: { isDev?: boolean }
): SecurityHeader[] {
  return [
    {
      key: "Content-Security-Policy",
      value: buildContentSecurityPolicy(supabaseUrl, options),
    },
    {
      key: "X-Content-Type-Options",
      value: "nosniff",
    },
    {
      key: "X-Frame-Options",
      value: "DENY",
    },
    {
      key: "Referrer-Policy",
      value: "strict-origin-when-cross-origin",
    },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
    {
      key: "Cross-Origin-Opener-Policy",
      value: "same-origin",
    },
    {
      key: "X-DNS-Prefetch-Control",
      value: "off",
    },
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    },
  ];
}
