export const UNREAD_CLASS = "ai1-tab-unread";

export function unreadClass(className: string, unread: boolean): string {
  const names = className.split(/\s+/).filter((name) => name && name !== UNREAD_CLASS);
  if (unread) names.push(UNREAD_CLASS);
  return names.join(" ");
}

// Stored data can come from an older or damaged profile.
export function storedUnreadIds(data: unknown): string[] {
  if (!Array.isArray(data)) return [];
  return [...new Set(data.filter((id): id is string => typeof id === "string" && id !== ""))];
}
