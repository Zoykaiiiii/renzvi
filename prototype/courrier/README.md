# Courrier dans Flowzvi

Le composant React et TypeScript vit dans `prototype/components/ui/shadcn-studio-email-application-01.tsx`. Le projet utilise déjà shadcn, Tailwind et TypeScript. La feuille de styles de Courrier reprend les variables du tableau de bord dans `site/dash/courrier.css`.

Depuis `prototype/`, exécuter `npm ci` puis `node scripts/build-courrier.mjs` après une modification du composant. Le bundle généré dans `site/dash/courrier.js` est chargé à l’ouverture de Courrier.

## Activer Gmail

Activer l’API Gmail dans le projet Google Cloud et créer un identifiant OAuth de type **Application Web**. Autoriser les origines JavaScript de Flowzvi et ajouter les comptes qui participeront aux tests. Définir `FLOWZVI_GMAIL_CLIENT_ID` avec l’identifiant client public de type `*.apps.googleusercontent.com` sur le projet Vercel qui construit `prototype/`, puis reconstruire. Sur un hébergement direct de `site/`, renseigner la balise méta `flowzvi-gmail-client-id` du dashboard. [Configuration OAuth Google](https://developers.google.com/identity/protocols/oauth2)

L’autorisation Gmail est distincte de la connexion à Flowzvi. Elle demande `gmail.readonly` lorsque la personne ouvre la connexion dans Courrier. Le jeton reste en mémoire et le navigateur appelle directement Gmail. Seuls le titre de la tâche créée et son lien source sont enregistrés dans Flowzvi. Google classe ce périmètre comme restreint et demande une vérification avant une diffusion publique. [Autorisation dans le navigateur](https://developers.google.com/identity/oauth2/web/guides/use-token-model) · [Périmètres Gmail](https://developers.google.com/workspace/gmail/api/auth/scopes)

Avec l’autorisation de Google, placer le fichier Gmail approuvé dans `site/` et renseigner son chemin public via `FLOWZVI_GMAIL_ICON` ou la balise méta `flowzvi-gmail-icon`. L’enveloppe Flowzvi identifie le service par défaut. L’action d’autorisation utilise le G fourni par Google pour ce bouton. [Icônes de produits Google](https://about.google/brand-resource-center/brand-elements/#product-icons) · [Bouton Google](https://developers.google.com/identity/branding-guidelines)
