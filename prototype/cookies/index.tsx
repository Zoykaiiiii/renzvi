import { createRoot } from "react-dom/client";
import CookieConsentBlock, { type CookiePreferences } from "@/components/ui/cookie-consent";

export function mount(host: HTMLElement, preferences: CookiePreferences | null, save: (prefs: CookiePreferences) => void, focus: boolean) {
  const root = createRoot(host);
  root.render(<CookieConsentBlock open tabIndex={-1} ref={node => { if (focus) node?.focus(); }} defaultPreferences={preferences ?? {}} onChange={save} />);
  return () => root.unmount();
}
