import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];
const warnings = [];
const info = [];

const IGNORE_DIRS = new Set([
  ".git",
  "node_modules",
  ".next",
  ".test-dist",
  "out",
  "build",
]);

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, files);
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

const allFiles = walk(root);
const codeFiles = allFiles.filter((file) => {
  const rel = path.relative(root, file).replace(/\\/g, "/");
  if (rel.startsWith("scripts/static-audit.mjs") || rel.startsWith("tests/")) {
    return false;
  }
  return /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(file);
});

// 1. Dangerous XSS / dynamic execution patterns
const dangerousPatterns = [
  { name: "dangerouslySetInnerHTML", regex: /\bdangerouslySetInnerHTML\b/ },
  { name: "innerHTML assignment", regex: /\.innerHTML\s*=/ },
  { name: "outerHTML assignment", regex: /\.outerHTML\s*=/ },
  { name: "document.write", regex: /\bdocument\.write\s*\(/ },
  { name: "eval()", regex: /\beval\s*\(/ },
  { name: "new Function()", regex: /\bnew\s+Function\s*\(/ },
];

// 2. High-confidence secret / privileged key patterns (never log matched values!)
const secretPatterns = [
  { name: "Supabase service role env reference", regex: /SUPABASE_SERVICE_ROLE/i },
  { name: "service_role key literal", regex: /service_role/i },
  { name: "Private key block", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "Hardcoded JWT token", regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
  { name: "GitHub personal access token", regex: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/ },
];

for (const file of codeFiles) {
  const rel = path.relative(root, file).replace(/\\/g, "/");
  const content = fs.readFileSync(file, "utf8");

  for (const pattern of dangerousPatterns) {
    if (pattern.regex.test(content)) {
      errors.push(`[XSS/Exec] ${rel}: found ${pattern.name}`);
    }
  }

  for (const pattern of secretPatterns) {
    if (pattern.regex.test(content)) {
      errors.push(`[Secret/Privilege] ${rel}: matched ${pattern.name}`);
    }
  }

  // 3. Ensure client components do not reference non-public env vars
  const isClientComponent = /^\s*["']use client["'];?/m.test(content);
  if (isClientComponent) {
    const envMatches = content.matchAll(/process\.env\.([A-Za-z0-9_]+)/g);
    for (const match of envMatches) {
      const envName = match[1];
      if (!envName.startsWith("NEXT_PUBLIC_") && envName !== "NODE_ENV") {
        errors.push(
          `[Client Env] ${rel}: references non-public env var ${envName}`
        );
      }
    }
  }

  // 4. Auth CAPTCHA checks: every signInWithPassword / signUp / resetPasswordForEmail must pass captchaToken
  const authCalls = [
    "signInWithPassword",
    "signUp",
    "resetPasswordForEmail",
  ];
  for (const method of authCalls) {
    if (content.includes(`supabase.auth.${method}(`) && !content.includes("captchaToken")) {
      errors.push(
        `[Auth CAPTCHA] ${rel}: calls supabase.auth.${method}() without captchaToken`
      );
    }
  }

  // 5. Internal raw <a href="/..."> check in app/
  if (rel.startsWith("app/") && /<a\s[^>]*href=["']\/(?!\/)/.test(content)) {
    errors.push(
      `[Routing] ${rel}: uses raw <a> tag for an internal app route (use next/link)`
    );
  }
}

// 6. Verify PostgREST .or() filter hardening in app/chat/page.tsx
const chatPath = path.join(root, "app/chat/page.tsx");
if (fs.existsSync(chatPath)) {
  const chatContent = fs.readFileSync(chatPath, "utf8");
  if (chatContent.includes(".or(") && !chatContent.includes("isValidUuid")) {
    errors.push(
      "[Filter Injection] app/chat/page.tsx uses .or() without isValidUuid validation"
    );
  }
}

// 7. Secret scan on docs/config text files (skip package-lock.json and .env*)
for (const file of allFiles) {
  const rel = path.relative(root, file).replace(/\\/g, "/");
  if (
    rel === "package-lock.json" ||
    rel.startsWith("scripts/static-audit.mjs") ||
    rel.startsWith("tests/") ||
    rel.startsWith("docs/")
  ) {
    continue;
  }
  if (!/\.(json|yml|yaml|env|md|toml)$/.test(file)) continue;
  const content = fs.readFileSync(file, "utf8");
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(content)) {
    errors.push(`[Secret] ${rel}: contains private key header`);
  }
  if (/\bgh[pousr]_[A-Za-z0-9]{30,}\b/.test(content)) {
    errors.push(`[Secret] ${rel}: contains GitHub token pattern`);
  }
}

// 8. Migration consistency check
const migrationsDir = path.join(root, "supabase", "migrations");
if (!fs.existsSync(migrationsDir)) {
  info.push(
    "[Migrations] supabase/migrations/ is not present in this checkout. Database RLS/schema checks require owner SQL audit."
  );
} else {
  const sqlFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  if (sqlFiles.length === 0) {
    warnings.push("[Migrations] supabase/migrations/ exists but contains no .sql files.");
  } else {
    const timestamps = sqlFiles.map((f) => f.split("_")[0]);
    const sorted = [...timestamps].sort();
    if (JSON.stringify(timestamps) !== JSON.stringify(sorted)) {
      errors.push("[Migrations] Migration filenames are not strictly ordered.");
    }
    info.push(`[Migrations] Verified ordering of ${sqlFiles.length} SQL migration(s).`);
  }
}

console.log("=== Little Help Static Security & Consistency Audit ===");
for (const msg of info) console.log(`INFO: ${msg}`);
for (const msg of warnings) console.warn(`WARN: ${msg}`);
for (const msg of errors) console.error(`ERROR: ${msg}`);

console.log(
  `Scanned ${codeFiles.length} code files — ${errors.length} error(s), ${warnings.length} warning(s).`
);

if (errors.length > 0) {
  process.exit(1);
}
