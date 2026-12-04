export const CATEGORIES = [
  "Email & calendar",
  "Files & docs",
  "Chat & meetings",
  "Productivity",
  "Project management",
  "Design",
  "Developer tools",
  "CRM & sales",
  "Support",
  "Marketing & ads",
  "Payments & finance",
  "HR & recruiting",
  "Commerce",
  "Social & content",
  "Data & analytics",
  "Health",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SLUG_MAX_LENGTH = 60;
