/** Loose email check shared by the browser and the server: something@something.something, no spaces. */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const EMAIL_HINT = "That doesn’t look like an email address. Try name@company.com.";

export function emailProblem(value: string): string | undefined {
  const v = value.trim();
  if (!v) return "Enter your work email.";
  if (!EMAIL_RE.test(v)) return EMAIL_HINT;
}

export const isEmailError = (msg?: string) => msg === EMAIL_HINT || msg === "Enter your work email.";

/** Free and personal mailbox providers. The contact form asks for a work address instead. */
const PERSONAL = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "ymail.com", "outlook.com", "hotmail.com", "live.com", "msn.com",
  "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "gmx.net", "mail.com",
  "yandex.com", "yandex.ru", "zoho.com", "qq.com", "163.com", "ukr.net", "mail.ru",
]);

export const WORK_EMAIL_FORMAT = "Check the email: it should look like name@company.com.";
export const WORK_EMAIL_PERSONAL = "Use your work email, not a personal one.";

/** For the contact form: a complete address on a company domain. */
export function workEmailProblem(value: string): string | undefined {
  const v = value.trim().toLowerCase();
  if (!v) return "Enter your work email.";
  if (!EMAIL_RE.test(v)) return WORK_EMAIL_FORMAT;
  const domain = v.split("@")[1];
  if (PERSONAL.has(domain) || /^(yahoo|hotmail|outlook|live)\.[a-z.]+$/.test(domain)) return WORK_EMAIL_PERSONAL;
}

/** Team sizes on the contact form, as stored. Shown with an en dash ("1–10"). */
export const TEAM_SIZES = ["1-10", "11-50", "51-200", "201+"] as const;
