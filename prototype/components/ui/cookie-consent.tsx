/*! Cookie Consent from Hirael <https://hirael.com/blocks/widgets/cookie-consent>
 * MIT · Mohammad Shehadeh · https://github.com/MohammadShehadeh/hirael */
"use client";

import * as React from "react";
import { Cookie } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";

export type CookiePreferences = Record<string, boolean>;

type Category = { id: string; required: boolean };
interface ConsentContext {
  prefs: CookiePreferences;
  setPref: (id: string, checked: boolean) => void;
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
  register: (category: Category) => () => void;
  acceptAll: () => void;
  rejectAll: () => void;
  save: () => void;
}

const CookieConsentContext = React.createContext<ConsentContext | null>(null);
export function useCookieConsent() {
  const context = React.useContext(CookieConsentContext);
  if (!context) throw new Error("CookieConsent parts must be used within <CookieConsent>");
  return context;
}

// Langue du bandeau : celle de la page (<html lang>), anglais si « en », sinon français.
const EN = typeof document !== "undefined" && document.documentElement.lang.startsWith("en");
const C = EN
  ? { dialog: "Cookie preferences", reduire: "Collapse", gerer: "Manage cookies", accepter: "Accept all", refuser: "Decline all", enregistrer: "Save",
      titre: "Cookies and privacy", texte: "Folva keeps your session on this device. You can also allow Spotify and YouTube covers.", plus: "Privacy",
      essentiels: "Essential", descEssentiels: "Sign-in and remembering your choices.",
      pochettes: "Playlist covers", descPochettes: "Showing Spotify and YouTube images sends them your IP address." }
  : { dialog: "Préférences de cookies", reduire: "Réduire", gerer: "Gérer les cookies", accepter: "Tout accepter", refuser: "Tout refuser", enregistrer: "Enregistrer",
      titre: "Cookies et confidentialité", texte: "Folva garde ta session sur cet appareil. Tu peux aussi autoriser l’affichage des pochettes Spotify et YouTube.", plus: "Confidentialité",
      essentiels: "Essentiels", descEssentiels: "Connexion et mémorisation de tes choix.",
      pochettes: "Pochettes de playlists", descPochettes: "Afficher les images de Spotify et YouTube leur transmet ton adresse IP." };

interface CookieConsentProps extends Omit<React.ComponentProps<"div">, "onChange"> {
  storageKey?: string;
  position?: "fixed" | "absolute";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultPreferences?: CookiePreferences;
  onChange?: (prefs: CookiePreferences) => void;
}

function useStoredChoice(key: string) {
  const subscribe = React.useCallback((cb: () => void) => {
    const listener = (e: StorageEvent) => { if (e.key === key || e.key === null) cb(); };
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }, [key]);
  const read = React.useCallback(() => {
    try { return localStorage.getItem(key); } catch { return null; }
  }, [key]);
  const raw = React.useSyncExternalStore<string | null | undefined>(subscribe, read, () => undefined);
  return React.useMemo(() => {
    if (raw == null) return raw;
    try {
      const prefs = JSON.parse(raw);
      if (prefs && typeof prefs === "object" && !Array.isArray(prefs) && Object.values(prefs).every(v => typeof v === "boolean")) {
        return prefs as CookiePreferences;
      }
    } catch { /* Redemander le choix si le stockage est illisible. */ }
    return null;
  }, [raw]);
}

export function CookieConsent({
  storageKey = "cookie-consent", position = "fixed", open: controlledOpen, onOpenChange,
  defaultPreferences, onChange, className, children, ...props
}: CookieConsentProps) {
  const stored = useStoredChoice(storageKey);
  const [dismissed, setDismissed] = React.useState(false);
  const [draft, setDraft] = React.useState<CookiePreferences | null>(null);
  const [expanded, setExpanded] = React.useState(false);
  const categories = React.useRef(new Map<string, Category>());
  const prefs = draft ?? stored ?? defaultPreferences ?? {};
  const register = React.useCallback((category: Category) => {
    categories.current.set(category.id, category);
    return () => { categories.current.delete(category.id); };
  }, []);

  function commit(choice: "all" | "required" | "custom") {
    const next: CookiePreferences = {};
    for (const { id, required } of categories.current.values()) {
      next[id] = required || choice === "all" || (choice === "custom" && Boolean(prefs[id]));
    }
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Le choix reste valable sur la page. */ }
    setDraft(next);
    setExpanded(false);
    setDismissed(true);
    onChange?.(next);
    onOpenChange?.(false);
  }

  if (!(controlledOpen ?? (stored === null && !dismissed))) return null;
  return (
    <CookieConsentContext.Provider value={{
      prefs, setPref: (id, checked) => setDraft(prev => ({ ...(prev ?? prefs), [id]: checked })),
      expanded, setExpanded, register, acceptAll: () => commit("all"), rejectAll: () => commit("required"), save: () => commit("custom"),
    }}>
      <div className="flowzvi-cookie-ui">
        <div role="dialog" aria-modal={false} aria-label={C.dialog}
          data-slot="cookie-consent" data-position={position} data-expanded={expanded ? "" : undefined}
          onKeyDown={e => {
            if (e.key !== "Escape" || !expanded) return;
            e.stopPropagation();
            setExpanded(false);
            e.currentTarget.querySelector<HTMLButtonElement>('[data-slot="cookie-consent-manage"]')?.focus();
          }}
          className={cn(position === "fixed" ? "fixed" : "absolute",
            "bottom-3 start-3 z-50 flex w-[calc(100%-1.5rem)] max-w-[300px] flex-col gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-lg", className)}
          {...props}>{children}</div>
      </div>
    </CookieConsentContext.Provider>
  );
}

export function CookieConsentTitle({ children, className, ...props }: React.ComponentProps<"h2">) {
  return <h2 data-slot="cookie-consent-title" className={cn("flex items-center gap-2 text-sm font-semibold", className)} {...props}>
    <Cookie aria-hidden className="size-4 shrink-0 text-muted-foreground" />{children}</h2>;
}

export function CookieConsentDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="cookie-consent-description" className={cn("text-[13px] leading-snug text-muted-foreground", className)} {...props} />;
}

export function CookieConsentCategories({ className, ...props }: React.ComponentProps<"div">) {
  const { expanded } = useCookieConsent();
  // Les catégories doivent rester inscrites pour « Tout accepter » et « Tout refuser » dès le premier affichage.
  return <div data-slot="cookie-consent-categories" hidden={!expanded}
    className={cn("flex flex-col divide-y divide-border rounded-md border border-border", className)} {...props} />;
}

interface CategoryProps extends Omit<React.ComponentProps<"div">, "children"> {
  id: string;
  name: React.ReactNode;
  description?: React.ReactNode;
  required?: boolean;
}
export function CookieConsentCategory({ id, name, description, required = false, className, ...props }: CategoryProps) {
  const { prefs, setPref, register } = useCookieConsent();
  React.useLayoutEffect(() => register({ id, required }), [id, required, register]);
  const switchId = React.useId();
  return <Field orientation="horizontal" data-slot="cookie-consent-category" data-required={required ? "" : undefined}
    className={cn("justify-between gap-3 p-3", className)} {...props}>
    <FieldContent className="min-w-0 gap-1">
      <FieldLabel htmlFor={switchId}>{name}{required && <span className="text-xs text-muted-foreground">Toujours actifs</span>}</FieldLabel>
      {description && <FieldDescription id={switchId + "-help"} className="text-xs">{description}</FieldDescription>}
    </FieldContent>
    <Switch id={switchId} size="sm" checked={required || Boolean(prefs[id])} disabled={required}
      aria-describedby={description ? switchId + "-help" : undefined} onCheckedChange={value => setPref(id, value)} />
  </Field>;
}

export function CookieConsentActions({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="cookie-consent-actions" className={cn("flex flex-wrap items-center gap-2", className)} {...props} />;
}
type ButtonProps = React.ComponentProps<typeof Button>;

export function CookieConsentManage({ children, ...props }: ButtonProps) {
  const { expanded, setExpanded } = useCookieConsent();
  return <Button type="button" variant="ghost" size="sm" data-slot="cookie-consent-manage" aria-expanded={expanded}
    onClick={() => setExpanded(!expanded)} {...props}>{children ?? (expanded ? C.reduire : C.gerer)}</Button>;
}
export function CookieConsentAcceptAll({ children = C.accepter, ...props }: ButtonProps) {
  const { acceptAll } = useCookieConsent();
  return <Button type="button" size="sm" data-slot="cookie-consent-accept-all" onClick={acceptAll} {...props}>{children}</Button>;
}
export function CookieConsentRejectAll({ children = C.refuser, ...props }: ButtonProps) {
  const { rejectAll } = useCookieConsent();
  return <Button type="button" variant="outline" size="sm" data-slot="cookie-consent-reject-all" onClick={rejectAll} {...props}>{children}</Button>;
}
export function CookieConsentSave({ children = C.enregistrer, ...props }: ButtonProps) {
  const { expanded, save } = useCookieConsent();
  return expanded ? <Button type="button" size="sm" data-slot="cookie-consent-save" onClick={save} {...props}>{children}</Button> : null;
}
export function CookieConsentLink({ className, ...props }: React.ComponentProps<"a">) {
  return <a data-slot="cookie-consent-link" className={cn("underline underline-offset-4 hover:text-foreground", className)} {...props} />;
}

export default function CookieConsentBlock(props: CookieConsentProps) {
  return <CookieConsent storageKey="flowzvi:cookies" {...props}>
    <div className="flex flex-col gap-1.5">
      <CookieConsentTitle className="text-sm [&>svg]:size-4">{C.titre}</CookieConsentTitle>
      <CookieConsentDescription className="text-xs">{C.texte}{" "}
        <CookieConsentLink href="/legal.html#navigateur">{C.plus}</CookieConsentLink>
      </CookieConsentDescription>
    </div>
    <CookieConsentCategories>
      <CookieConsentCategory id="necessary" name={C.essentiels} description={C.descEssentiels} required />
      <CookieConsentCategory id="playlistCovers" name={C.pochettes} description={C.descPochettes} />
    </CookieConsentCategories>
    <CookieConsentActions>
      <CookieConsentAcceptAll /><CookieConsentRejectAll /><CookieConsentSave /><CookieConsentManage />
    </CookieConsentActions>
  </CookieConsent>;
}
