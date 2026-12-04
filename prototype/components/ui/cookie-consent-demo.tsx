"use client";

import * as React from "react";
import {
  CookieConsent, CookieConsentTitle, CookieConsentDescription, CookieConsentLink,
  CookieConsentCategories, CookieConsentCategory, CookieConsentActions,
  CookieConsentAcceptAll, CookieConsentRejectAll, CookieConsentSave, CookieConsentManage,
  type CookiePreferences,
} from "@/components/ui/cookie-consent";

const categories = { necessary: "les essentiels", analytics: "la mesure d’audience", marketing: "le marketing" };

export default function CookieConsentDemo() {
  const [open, setOpen] = React.useState(true);
  const [choice, setChoice] = React.useState<CookiePreferences | null>(null);
  return <section className="relative grid min-h-[420px] place-items-center p-6">
    {!open && <div>
      <p>Ton accord couvre {Object.entries(categories).filter(([id]) => choice?.[id]).map(([, label]) => label).join(", ")}.</p>
      <button type="button" onClick={() => setOpen(true)}>Revoir les choix</button>
    </div>}
    <CookieConsent position="absolute" storageKey="cookie-consent-demo" open={open} onOpenChange={setOpen} onChange={setChoice}>
      <div className="flex flex-col gap-2">
        <CookieConsentTitle>Préférences de cookies</CookieConsentTitle>
        <CookieConsentDescription>Essaie les catégories de cet exemple.{" "}
          <CookieConsentLink href="/legal.html#navigateur">Confidentialité de Flowzvi</CookieConsentLink>
        </CookieConsentDescription>
      </div>
      <CookieConsentCategories>
        <CookieConsentCategory id="necessary" name="Essentiels" description="Connexion et sécurité." required />
        <CookieConsentCategory id="analytics" name="Mesure d’audience" description="Visites et utilisation des fonctionnalités." />
        <CookieConsentCategory id="marketing" name="Marketing" description="Mesure des campagnes." />
      </CookieConsentCategories>
      <CookieConsentActions>
        <CookieConsentAcceptAll /><CookieConsentRejectAll /><CookieConsentSave /><CookieConsentManage />
      </CookieConsentActions>
    </CookieConsent>
  </section>;
}
