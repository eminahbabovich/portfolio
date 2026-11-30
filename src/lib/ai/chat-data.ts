import { contact } from "../../data/contact";
import { profile } from "../../data/profile";
import { t, type Locale, type UiKey } from "../../i18n/ui";
import { MAX_QUESTION_CHARS } from "./config";

/** Everything the lazily loaded chat panel needs, in one page's language. */
export function buildChatData(locale: Locale, dev: boolean) {
  const tl = (key: UiKey) => t(locale, key);
  return {
    locale,
    siteKey: dev ? contact.turnstileTestSiteKey : contact.turnstileSiteKey,
    action: "chat",
    maxChars: MAX_QUESTION_CHARS,
    email: profile.email,
    suggestions: [tl("ask.q1"), tl("ask.q2"), tl("ask.q3")],
    strings: {
      title: tl("ask.title"),
      hint: tl("ask.hint"),
      close: tl("chat.close"),
      inputLabel: tl("ask.inputLabel"),
      placeholder: tl("ask.placeholder"),
      send: tl("ask.send"),
      writing: tl("chat.writing"),
      you: tl("chat.you"),
      assistant: tl("chat.assistant"),
      disclaimer: tl("chat.disclaimer"),
      fallback: tl("chat.fallback"),
      network: tl("chat.error.network"),
      turnstileFailed: tl("chat.error.turnstile_failed"),
      copyEmail: tl("action.copyEmail"),
      emailCopied: tl("toast.emailCopied"),
      copyBlocked: tl("toast.copyBlocked"),
    },
  };
}

export type ChatData = ReturnType<typeof buildChatData>;
