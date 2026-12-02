const scope = 'https://www.googleapis.com/auth/drive.file';

function script(src, ready) {
  if (ready()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    const timer = setTimeout(fail, 12000);
    function fail() { clearTimeout(timer); tag.remove(); reject(new Error('Google API unavailable')); }
    tag.src = src;
    tag.async = true;
    tag.onload = () => { if (!ready()) return fail(); clearTimeout(timer); resolve(); };
    tag.onerror = fail;
    document.head.append(tag);
  });
}

let libraries;
export function preparePicker() {
  if (libraries) return libraries;
  libraries = Promise.all([
    script('https://accounts.google.com/gsi/client', () => window.google?.accounts?.oauth2),
    script('https://apis.google.com/js/api.js', () => window.gapi)
      .then(() => new Promise((resolve, reject) => window.gapi.load('picker', {
        callback: resolve, onerror: reject, timeout: 12000, ontimeout: reject,
      }))),
  ]).catch(error => { libraries = null; throw error; });
  return libraries;
}

// Résout aussi l’attente si le formulaire est fermé pendant l’autorisation Google.
function interruptible(signal, start) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    const finish = callback => value => { signal.removeEventListener('abort', abort); callback(value); };
    try { start(finish(resolve), finish(reject)); }
    catch (error) { finish(reject)(error); }
  });
}

async function pickedDocument(config, token, signal, panel) {
  const g = window.google.picker;
  let picker, suspended = false;
  try {
    return await interruptible(signal, (resolve, reject) => {
      const view = new g.DocsView(g.ViewId.DOCS).setMimeTypes('application/pdf').setMode(g.DocsViewMode.LIST);
      picker = new g.PickerBuilder().addView(view)
        .setAppId(config.projectNumber).setDeveloperKey(config.apiKey).setOAuthToken(token)
        .setOrigin(location.origin).setLocale(config.locale).setMaxItems(1).setSelectableMimeTypes('application/pdf')
        .setCallback(result => {
          if (result[g.Response.ACTION] === g.Action.CANCEL) resolve(null);
          else if (result[g.Response.ACTION] === g.Action.PICKED) resolve(result[g.Response.DOCUMENTS]?.[0] ?? null);
          else if (result[g.Response.ACTION] === g.Action.ERROR) reject(new Error('Google Picker unavailable'));
        }).build();
      panel.suspend();
      suspended = true;
      picker.setVisible(true);
    });
  } finally {
    try { picker?.dispose(); }
    finally { if (suspended) panel.resume(); }
  }
}

export async function pickPdf(config, signal, panel, maxBytes) {
  // Appelé directement depuis le clic pour laisser Google ouvrir sa fenêtre d’autorisation.
  const token = await interruptible(signal, (resolve, reject) => {
    const oauth = window.google.accounts.oauth2;
    oauth.initTokenClient({
      client_id: config.clientId, scope, include_granted_scopes: false,
      callback: response => {
        if (response.error === 'access_denied') resolve(null);
        else if (!response.access_token || !oauth.hasGrantedAllScopes(response, scope)) reject(new Error('Google Drive authorization failed'));
        else resolve(response.access_token);
      },
      error_callback: error => error.type === 'popup_closed' ? resolve(null) : reject(new Error('Google popup unavailable')),
    }).requestAccessToken({ prompt: 'select_account' });
  });
  if (!token) return null;
  const picked = await pickedDocument(config, token, signal, panel);
  if (!picked) return null;

  const g = window.google.picker;
  const id = picked[g.Document.ID];
  if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) throw driveError('drivePdfRequired');
  // Certains liens partagés exigent leur clé en plus de l’accès donné par Picker.
  const resourceKey = picked[g.Document.RESOURCE_KEY ?? 'resourceKey'];
  const headers = { Authorization: `Bearer ${token}` };
  if (typeof resourceKey === 'string' && /^[\w-]+$/.test(resourceKey)) headers['X-Goog-Drive-Resource-Keys'] = `${id}/${resourceKey}`;
  async function request(params, requestSignal) {
    const url = new URL(`https://www.googleapis.com/drive/v3/files/${id}`);
    url.search = new URLSearchParams({ supportsAllDrives: 'true', ...params });
    const response = await fetch(url, { headers, signal: requestSignal, cache: 'no-store' });
    if ([401, 403, 404].includes(response.status)) throw driveError('driveAccessError');
    if (!response.ok) throw driveError('driveUnavailable');
    return response;
  }

  const info = await (await request({ fields: 'name,mimeType,size,webViewLink,capabilities(canDownload)' }, signal)).json();
  if (info.mimeType !== 'application/pdf' || !info.name?.trim()) throw driveError('drivePdfRequired');
  if (info.capabilities?.canDownload === false) throw driveError('driveAccessError');
  checkSize(Number(info.size));
  return {
    name: info.name, url: info.webViewLink,
    async download(requestSignal) {
      const response = await request({ alt: 'media' }, requestSignal);
      const stream = response.body.getReader();
      const chunks = [];
      let bytes = 0;
      try {
        checkSize(Number(response.headers.get('content-length')));
        for (;;) {
          const { value, done } = await stream.read();
          if (done) break;
          bytes += value.byteLength;
          checkSize(bytes);
          chunks.push(value);
        }
      } catch (error) {
        void stream.cancel().catch(() => {});
        throw error;
      } finally { stream.releaseLock(); }
      return new File(chunks, info.name, { type: 'application/pdf' });
    },
  };

  function checkSize(bytes) {
    if (bytes > maxBytes) throw driveError('pdfTooLarge', maxBytes / 1048576);
  }
}

function driveError(key, ...args) {
  return Object.assign(new Error(key), { drive: [key, ...args] });
}
