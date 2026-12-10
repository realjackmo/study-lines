/** Loose email check shared by the browser and the server: something@something.something, no spaces. */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const EMAIL_HINT = "That doesn’t look like an email address. Try name@company.com.";

export function emailProblem(value: string): string | undefined {
  const v = value.trim();
  if (!v) return "Enter your work email.";
  if (!EMAIL_RE.test(v)) return EMAIL_HINT;
}

export const isEmailError = (msg?: string) => msg === EMAIL_HINT || msg === "Enter your work email.";
