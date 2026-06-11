export const APP_DISPLAY_NAME = "Focus Coach";

export const NAME_CAPTURE_GREETING_MESSAGE = `Welcome to ${APP_DISPLAY_NAME}. What name would you like me to use throughout our conversation?`;

export function isUserVisibleChatMessage(role: string): boolean {
  return role === "user" || role === "assistant";
}
