This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Google Drive dans le Cahier

Activer Google Picker API et Google Drive API dans le même projet Google Cloud. Ajouter les origines JavaScript de Flowzvi à un client OAuth de type **Application Web**. Restreindre la clé publique aux deux API, aux sites Flowzvi et à `https://docs.google.com/*` pour Picker.

- `FLOWZVI_DRIVE_CLIENT_ID` contient l’identifiant OAuth public.
- `FLOWZVI_DRIVE_API_KEY` contient la clé publique de Google Picker.
- `FLOWZVI_DRIVE_PROJECT_NUMBER` contient le numéro numérique du projet Google Cloud.

Le build copie ces valeurs dans les balises `flowzvi-drive-*` du dashboard. Pour un hébergement direct de `site/`, renseigner ces balises. L’autorisation `drive.file` est demandée au clic. Le jeton vit dans le formulaire, et le PDF sélectionné suit l’import privé habituel du Cahier. [Configuration Google Picker](https://developers.google.com/workspace/drive/picker/guides/web-picker)

L’icône Drive du formulaire et du fichier sélectionné est l’asset officiel. Google Drive est une marque de Google LLC. [Consignes de marque Google Drive](https://developers.google.com/workspace/drive/api/guides/branding)
