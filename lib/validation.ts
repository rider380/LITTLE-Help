export const USER_ROLES = ["seeker", "helper", "both"] as const;
export const REQUEST_CATEGORIES = [
  "Food & Essentials",
  "Medical Support",
  "Education",
  "Shelter & Housing",
  "Clothing",
  "Other Needs",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | null | undefined): value is string {
  if (typeof value !== "string") return false;
  return UUID_REGEX.test(value.trim());
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidEmail(value: string): boolean {
  const normalized = normalizeEmail(value);
  if (normalized.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function isValidPhone(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 7 || trimmed.length > 30) return false;
  if (!/^[+\d(][\d\s()\-./]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function validatePassword(value: string): string | null {
  if (value.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (value.length > 128) {
    return "Password must be 128 characters or fewer.";
  }
  if (!/[a-z]/.test(value)) {
    return "Password must include at least one lowercase letter.";
  }
  if (!/[A-Z]/.test(value)) {
    return "Password must include at least one uppercase letter.";
  }
  if (!/\d/.test(value)) {
    return "Password must include at least one digit.";
  }
  if (!/[^A-Za-z0-9\s]/.test(value)) {
    return "Password must include at least one special symbol.";
  }
  return null;
}

export function validateRegistration(input: {
  name: string;
  email: string;
  phone: string;
  country: string;
  role: string;
  password: string;
  confirmPassword: string;
  terms: boolean;
}): string | null {
  if (input.name.trim().length < 2) return "Please enter your full name.";
  if (input.name.trim().length > 100) return "Full name must be 100 characters or fewer.";
  if (!isValidEmail(input.email)) return "Please enter a valid email address.";
  if (input.phone.trim().length < 7) return "Please enter a valid phone number.";
  if (input.phone.trim().length > 30) return "Phone number must be 30 characters or fewer.";
  if (!isValidPhone(input.phone)) return "Please enter a valid phone number.";
  if (input.country.trim().length < 2) return "Please enter your country.";
  if (input.country.trim().length > 100) return "Country must be 100 characters or fewer.";
  if (!USER_ROLES.includes(input.role as UserRole)) return "Please select a valid account role.";

  const passwordError = validatePassword(input.password);
  if (passwordError) return passwordError;
  if (input.password !== input.confirmPassword) return "Passwords do not match.";
  if (!input.terms) return "Please accept the Terms and Conditions.";
  return null;
}

export function validateHelpRequest(input: {
  title: string;
  category: string;
  description: string;
  amount: string;
  location: string;
}): string | null {
  if (input.title.trim().length < 3) return "Request title must contain at least 3 characters.";
  if (input.title.trim().length > 150) return "Request title must be 150 characters or fewer.";
  if (!REQUEST_CATEGORIES.includes(input.category as (typeof REQUEST_CATEGORIES)[number])) {
    return "Please select a valid help category.";
  }
  if (input.description.trim().length < 20) {
    return "Description must contain at least 20 characters.";
  }
  if (input.description.trim().length > 3000) {
    return "Description must be 3000 characters or fewer.";
  }
  if (input.location.trim().length < 2) return "Please enter your location.";
  if (input.location.trim().length > 200) return "Location must be 200 characters or fewer.";

  if (input.amount.trim()) {
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) return "Please enter a valid amount.";
    if (amount > 1_000_000_000) return "Amount is too large.";
  }
  return null;
}

export function validateChatMessage(value: string): string | null {
  const text = value.trim();
  if (!text) return "Enter a message.";
  if (text.length > 3000) return "Message must be 3000 characters or fewer.";
  return null;
}
