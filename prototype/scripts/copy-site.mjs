// Copie le site statique (dashboard, login, légal…) dans public/ pour qu'il reste servi aux mêmes adresses.
// L'ancienne landing (index.html et ses scripts) n'est pas copiée : la page d'accueil est celle de Next.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const testUrl = process.env.RENZVI_WHOP_TEST_SUPABASE_URL;
const testKey = process.env.RENZVI_WHOP_TEST_SUPABASE_PUBLISHABLE_KEY;
if (testUrl || testKey) {
  const url = new URL(testUrl ?? '');
  if (process.env.VERCEL_ENV === 'production' || process.env.VERCEL_TARGET_ENV === 'production' ||
      !testKey || !/^sb_publishable_[\w-]+$/.test(testKey) || url.hostname.includes('xjkmztfsyyccveaeyzov') ||
      url.href !== url.origin + '/' || (url.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(url.hostname))) {
    throw new Error('Whop Sandbox requires a separate test Supabase project and a publishable key');
  }
}
const skip = new Set(['index.html', 'landing.js', 'lockin.js', 'vercel.json']);
rmSync('public', { recursive: true, force: true });
cpSync('../site', 'public', { recursive: true, filter: (src) => !skip.has(src.replace(/^\.\.\/site\/?/, '')) });
const gmailClientId = process.env.FLOWZVI_GMAIL_CLIENT_ID ?? '';
const gmailIcon = process.env.FLOWZVI_GMAIL_ICON ?? '';
const drive = {
  'client-id': process.env.FLOWZVI_DRIVE_CLIENT_ID ?? '',
  'api-key': process.env.FLOWZVI_DRIVE_API_KEY ?? '',
  'project-number': process.env.FLOWZVI_DRIVE_PROJECT_NUMBER ?? '',
};
if (gmailClientId || gmailIcon || Object.values(drive).some(Boolean)) {
  if (gmailClientId && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(gmailClientId)) throw new Error('Identifiant client Gmail invalide');
  if (gmailIcon && !/^\/(?:[\w-]+\/)*[\w-]+\.(?:svg|png|webp)$/.test(gmailIcon)) throw new Error('Chemin de l’icône Gmail invalide');
  if (drive['client-id'] && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(drive['client-id'])) throw new Error('Identifiant client Drive invalide');
  if (drive['api-key'] && !/^[\w-]+$/.test(drive['api-key'])) throw new Error('Clé publique Drive invalide');
  if (drive['project-number'] && !/^\d+$/.test(drive['project-number'])) throw new Error('Numéro de projet Drive invalide');
  const file = 'public/dashboard.html';
  let html = readFileSync(file, 'utf8')
    .replace('name="flowzvi-gmail-icon" content=""', `name="flowzvi-gmail-icon" content="${gmailIcon}"`);
  if (gmailClientId) html = html.replace(/name="flowzvi-gmail-client-id" content="[^"]*"(?: data-origin="[^"]*")?/,
    `name="flowzvi-gmail-client-id" content="${gmailClientId}"`);
  for (const [key, value] of Object.entries(drive)) {
    html = html.replace(`name="flowzvi-drive-${key}" content=""`, `name="flowzvi-drive-${key}" content="${value}"`);
  }
  writeFileSync(file, html);
}
if (testUrl) {
  const landing = 'public/dash/session-landing.js';
  writeFileSync(landing, readFileSync(landing, 'utf8').replace('sb-xjkmztfsyyccveaeyzov-auth-token', `sb-${new URL(testUrl).hostname.split('.')[0]}-auth-token`));
  for (const file of ['public/login.html', 'public/dashboard.html']) {
    const html = readFileSync(file, 'utf8')
      .replace(/const SUPABASE_URL = '[^']+';/, `const SUPABASE_URL = ${JSON.stringify(new URL(testUrl).origin)};`)
      .replace(/const SUPABASE_KEY = '[^']+';/, `const SUPABASE_KEY = ${JSON.stringify(testKey)};`)
      .replace('const WHOP_TEST = false;', 'const WHOP_TEST = true;');
    writeFileSync(file, html);
  }
}
