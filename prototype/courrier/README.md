# Mail dans Flowzvi

Le projet Next.js utilise déjà shadcn, Tailwind CSS et TypeScript. Dans `prototype/`, shadcn place ses composants dans `components/ui/` via l’alias `@/components/ui` et utilise `app/globals.css` pour les styles globaux. Le bloc [Email Application 01](https://shadcnstudio.com/blocks/dashboard-and-application/application-block#email-application-01) se trouve dans `components/ui/shadcn-studio-email-application-01.tsx`. Il reçoit les conversations et les actions en props. `courrier/Courrier.tsx` relie ces props à Gmail et à Tâches. `courrier/demo.tsx` permet de prévisualiser le bloc avec des données d’exemple.

Depuis `prototype/`, exécuter `npm ci` puis `npm run build:courrier` après une modification du composant ou de `courrier/styles.css`. Les fichiers générés `site/dash/courrier.js` et `site/dash/courrier.css` sont chargés à la première ouverture de Mail.

## Activer Gmail

Dans Google Cloud, activer l’API Gmail et ajouter `https://renzvi.vercel.app/gmail-retour.html` aux URI de redirection autorisés du client OAuth **Application Web**. Ajouter les comptes de test si l’écran de consentement est en mode Test. La balise `flowzvi-gmail-client-id` de `site/dashboard.html` autorise le module pour le domaine indiqué. Le build de `prototype/` accepte une autre configuration publique via `FLOWZVI_GMAIL_CLIENT_ID`. [Configuration OAuth Google](https://developers.google.com/identity/protocols/oauth2/web-server)

Appliquer la migration `gmail_connexions` et déployer la fonction Supabase `gmail` avant le dashboard. Renseigner ces secrets dans Supabase Edge Functions.

- `GMAIL_CLIENT_ID` et `GMAIL_CLIENT_SECRET` correspondent au client OAuth Google.
- `GMAIL_REDIRECT_URI` configure les environnements supplémentaires. En production, la fonction utilise `https://renzvi.vercel.app/gmail-retour.html`, à autoriser dans Google Cloud. Son origine détermine le domaine qui peut appeler la fonction.
- `GMAIL_ENCRYPTION_KEY` est une clé aléatoire de 32 octets en base64, générée avec `openssl rand -base64 32`. Conserver la même clé entre les déploiements.

L’autorisation Gmail reste distincte de la connexion à Flowzvi et demande `gmail.readonly`. Lors de la première association, Flowzvi récupère un jeton de renouvellement et le chiffre dans une table privée. Mail retrouve le compte et renouvelle son accès après un rechargement. « Déconnecter de Mail » efface la connexion enregistrée. L’autorisation peut expirer ou être révoquée chez Google. Google fixe à sept jours la durée du jeton de renouvellement d’une application externe en mode Test avec cette autorisation. [Expiration des jetons Google](https://developers.google.com/identity/protocols/oauth2#expiration) · [Périmètres Gmail](https://developers.google.com/workspace/gmail/api/auth/scopes)

Le navigateur garde le jeton d’accès temporaire en mémoire et continue d’appeler Gmail directement. Les brouillons restent dans la session du panneau. Courrier affiche les images intégrées et les pièces jointes image sous le texte du message. Le bouton « Afficher les images distantes » charge les images hébergées par l’expéditeur pour ce message. L’envoi et l’ouverture des autres pièces jointes se font dans Gmail. La création d’une tâche enregistre son titre et son lien source dans Flowzvi.

La boîte de connexion utilise l’icône Gmail fournie par Google. Le chemin d’une icône approuvée peut être renseigné via `FLOWZVI_GMAIL_ICON` ou la balise méta `flowzvi-gmail-icon`. Le bouton d’autorisation utilise le G de Google. [Icône Gmail](https://www.gstatic.com/images/branding/product/1x/gmail_2020q4_48dp.png) · [Bouton Google](https://developers.google.com/identity/branding-guidelines)
