// Study S1 : le widget Cahier. On importe un cours une fois (PDF qui contient du texte, ou texte), puis on le lit par
// chapitres et on y cherche. La liste des cours et leurs chapitres sont dans la table study_courses ; l'original, jamais
// modifié, et le texte extrait sont dans le stockage privé « cours ». Le texte d'un cours est toujours affiché avec
// textContent : il n'est jamais interprété comme du HTML ni exécuté.
// Une sélection du texte peut devenir une flashcard (cartes.js), qui garde la position du passage pour y revenir.
// Utilise el, button, plural et listOf, définis par dashboard.html.
const CAHIER = {
  pdfBytes: 20 * 1048576, textBytes: 2 * 1048576, pdfPages: 200, chapters: 80,
  subject: 60, title: 120, chapterTitle: 80, results: 40, positions: 30,
  pdfjs: 'vendor/pdfjs-6.4.299/',
};
const CAHIER_KEYWORD = /^(chapitre|chapter|partie|part|leçon|lecon|séance|seance|thème|theme|module|unité|unite|section)\s+([0-9]{1,3}|[ivxlc]{1,7}|premier|première|premiere)\b/i;
const CAHIER_NUMBER = /^([0-9]{1,2}|[IVXLC]{1,7})\s*[.)–—-]\s+[A-ZÀ-ÖØ-Þ]/;
const CAHIER_MARKDOWN = /^#{1,2}\s+\S/;
const cahierUserError = text => Object.assign(new Error(text), { user: true });
const CAHIER_UNCLASSIFIED = 'Sans matière';
const cahierSubjectName = subject => subject === CAHIER_UNCLASSIFIED ? renzviT('unclassified') : subject;
const cahierDriveIcon = () => Object.assign(el('img', 'cahier-drive-icon'), {
  src: 'study/google-drive.png', width: 20, height: 20, alt: '', onerror(event) { event.currentTarget.style.visibility = 'hidden'; },
});
function cahierDriveUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.origin === 'https://drive.google.com' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
function cahierDriveSource(drive) {
  if (!drive) return null;
  const source = el('p', 'cahier-drive-source', renzviT('driveSource'));
  const url = cahierDriveUrl(drive.url);
  if (url) source.append(Object.assign(el('a', 'link', renzviT('driveOriginal')), {
    href: url, target: '_blank', rel: 'noopener noreferrer',
  }));
  return source;
}

// Sans accents ni majuscules, mais de la même longueur que le texte : une position trouvée vaut aussi dans le texte d'origine.
function cahierFold(text) {
  const out = new Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c < '\x80') { out[i] = c.toLowerCase(); continue; }
    const f = c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    out[i] = f.length === 1 ? f : c;
  }
  return out.join('');
}

function cahierClean(text) {
  return text.replace(/\r\n?/g, '\n').replace(/\u0000/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').normalize('NFC');
}

// Remet les chapitres en ordre et en état : positions valides, sans doublon, le premier au tout début du cours.
// Avec intro, le texte placé avant le premier titre devient un chapitre « Début » s'il est assez long.
function cahierTidy(list, pages, intro = false) {
  const valid = listOf(list)
    .filter(c => Number.isInteger(c?.page) && c.page >= 0 && c.page < pages.length && Number.isInteger(c.offset) && c.offset >= 0 && c.offset <= pages[c.page].length)
    .map(c => ({
      id: typeof c.id === 'string' && c.id ? c.id.slice(0, 40) : crypto.randomUUID(),
      title: String(c.title ?? '').replace(/\s+/g, ' ').trim().slice(0, CAHIER.chapterTitle) || 'Sans titre',
      page: c.page, offset: c.offset,
    }))
    .sort((a, b) => a.page - b.page || a.offset - b.offset)
    .filter((c, i, all) => i === 0 || c.page !== all[i - 1].page || c.offset !== all[i - 1].offset)
    .slice(0, CAHIER.chapters);
  if (!valid.length) return [{ id: crypto.randomUUID(), title: 'Tout le cours', page: 0, offset: 0 }];
  const before = (pages.slice(0, valid[0].page).join('\n') + pages[valid[0].page].slice(0, valid[0].offset)).trim().length;
  if (intro && before > 300) valid.unshift({ id: crypto.randomUUID(), title: 'Début', page: 0, offset: 0 });
  else Object.assign(valid[0], { page: 0, offset: 0 });
  return valid.slice(0, CAHIER.chapters);
}

// Propose des chapitres : le sommaire du PDF s'il en a un, sinon les lignes qui ressemblent à des titres.
function cahierGuess(pages, outline = []) {
  if (outline.length >= 2) {
    // Le sommaire donne la page ; on cherche le titre dans la page pour commencer au bon endroit.
    return cahierTidy(outline.map(o => {
      const at = Number.isInteger(o.page) && pages[o.page] != null ? cahierFold(pages[o.page]).indexOf(cahierFold(String(o.title ?? '').trim())) : -1;
      return { ...o, offset: at > 0 ? at : 0 };
    }), pages, true);
  }
  const keyword = [], numbered = [], seen = new Set();
  pages.forEach((text, page) => {
    for (const m of text.matchAll(/^[ \t]*(\S[^\n]*?)[ \t]*$/gm)) {
      const line = m[1];
      if (line.length < 3 || line.length > CAHIER.chapterTitle || /[,;:]$/.test(line)) continue;
      const into = CAHIER_KEYWORD.test(line) || CAHIER_MARKDOWN.test(line) ? keyword : CAHIER_NUMBER.test(line) && !/\.$/.test(line) ? numbered : null;
      if (!into) continue;
      // Un titre répété en haut de chaque page n'est gardé qu'une fois.
      const key = cahierFold(line);
      if (seen.has(key)) continue;
      seen.add(key);
      into.push({ title: line.replace(/^#+\s*/, ''), page, offset: m.index + m[0].indexOf(line) });
    }
  });
  // « Chapitre 2 » ou « # Titre » sont sûrs ; des lignes numérotées ne comptent que si elles ressemblent à un plan.
  const found = keyword.length >= 2 ? keyword : numbered.length >= 2 && numbered.length <= 40 ? numbered : keyword;
  return cahierTidy(found, pages, true);
}

// Les morceaux de pages qui forment un chapitre, de son début jusqu'au début du suivant.
function cahierSlices(pages, from, to) {
  const out = [];
  const last = to ? to.page : pages.length - 1;
  for (let page = from.page; page <= last; page++) {
    const start = page === from.page ? from.offset : 0;
    const end = to && page === to.page ? to.offset : pages[page].length;
    if (end > start) out.push({ page, start, end });
  }
  return out;
}

// Découpe un morceau de page en blocs de texte et sous-titres. Un sous-titre : une ligne « # … », ou une ligne courte,
// sans ponctuation finale, seule après une ligne vide (ou en tête), suivie de texte. Le « # » n'est pas affiché.
// Les lignes vides autour d'un sous-titre ne sont pas affichées non plus : chaque bloc garde sa vraie position.
function cahierSousTitres(page, start, end) {
  const out = [];
  let from = start, at = start, blank = true;
  const push = (a, b, titre) => {
    while (b > a && /\s/.test(page[b - 1])) b--;
    if (!titre) while (a < b && page[a] === '\n') a++;
    if (b > a) out.push({ start: a, end: b, titre });
  };
  while (at < end) {
    let nl = page.indexOf('\n', at);
    if (nl < 0 || nl > end) nl = end;
    const line = page.slice(at, nl), t = line.trim();
    const after = page.slice(nl + 1, Math.min(end, page.indexOf('\n', nl + 1) < 0 ? end : page.indexOf('\n', nl + 1))).trim();
    const md = /^#{1,6}\s+\S/.test(t);
    const court = blank && at > start && t.length >= 3 && t.length <= 70 && /^[A-ZÀ-ÖØ-Þ]/.test(t) && !/[.:;,!?…»)]$/.test(t) && after;
    if (md || court) {
      push(from, at, false);
      const lead = line.length - line.trimStart().length + (md ? t.match(/^#+\s+/)[0].length : 0);
      push(at + lead, nl, true);
      from = nl + 1;
    }
    blank = !t;
    at = nl + 1;
  }
  push(from, end, false);
  return out.length ? out : [{ start, end, titre: false }];
}

function cahierChapterAt(chapters, page, offset) {
  let index = 0;
  chapters.forEach((c, i) => { if (c.page < page || (c.page === page && c.offset <= offset)) index = i; });
  return index;
}

function cahierSearch(pages, folded, query, chapters) {
  const q = cahierFold(query.trim());
  const found = [];
  if (q.length < 2) return found;
  for (let page = 0; page < pages.length && found.length < CAHIER.results; page++) {
    for (let at = folded[page].indexOf(q); at >= 0 && found.length < CAHIER.results; at = folded[page].indexOf(q, at + q.length)) {
      const from = Math.max(0, at - 40), to = Math.min(pages[page].length, at + q.length + 60);
      found.push({
        page, offset: at, length: q.length, chapter: cahierChapterAt(chapters, page, at),
        before: (from > 0 ? '…' : '') + pages[page].slice(from, at).replace(/\s+/g, ' '),
        match: pages[page].slice(at, at + q.length),
        after: pages[page].slice(at + q.length, to).replace(/\s+/g, ' ') + (to < pages[page].length ? '…' : ''),
      });
    }
  }
  return found;
}

async function cahierReadText(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = new TextDecoder('utf-8').decode(bytes);
  // Un fichier enregistré sous Windows n'est souvent pas en UTF-8 : sans ça, les accents deviennent des « � ».
  if (text.includes('�')) text = new TextDecoder('windows-1252').decode(bytes);
  return { pages: [cahierClean(text)], outline: [] };
}

async function cahierPdfLib() {
  const lib = await import(new URL(`${CAHIER.pdfjs}pdf.min.js`, location.href).href);
  lib.GlobalWorkerOptions.workerSrc = new URL(`${CAHIER.pdfjs}pdf.worker.min.js`, location.href).href;
  return lib;
}

async function cahierImage(canvas) {
  const encode = type => new Promise(resolve => canvas.toBlob(resolve, type, .9));
  const blob = await encode('image/webp') ?? await encode('image/png');
  if (!blob) throw new Error('Image du PDF indisponible');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// Les positions viennent de l'original. Le texte sauvegardé et les offsets des notes restent intacts.
async function cahierFigures(page, lib, texte, pause) {
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(3, 1600 / Math.max(base.width, base.height)) });
  const canvas = Object.assign(el('canvas'), { width: Math.ceil(viewport.width), height: Math.ceil(viewport.height) });
  const ctx = canvas.getContext('2d');
  const captions = [...texte.matchAll(/^[ \t]*((?:fig(?:ure)?\.?|schéma|illustration)\s+([\w.-]+)[^\n]*)/gimu)]
    .filter(m => /^\d/.test(m[2]) || /^[A-Z]$/.test(m[2]));
  const rendu = page.render({ canvas, canvasContext: ctx, viewport, recordImages: true, recordOperations: captions.length > 0 });
  if (pause) rendu.onContinue = resume => { void pause().then(resume); };
  await rendu.promise;
  let original;
  const imagePage = () => original ??= cahierImage(canvas);
  const pageEntiere = async (offset = 0) => ({
    figures: [{ offset, src: await imagePage(), width: canvas.width, height: canvas.height, pleinePage: true }],
    page: imagePage,
  });
  if (!texte.trim()) return pageEntiere();
  let cursor = 0;
  const lines = (await page.getTextContent()).items.filter(i => i.str?.trim()).flatMap(i => {
    const fragment = i.str.trim().normalize('NFC');
    const offset = texte.indexOf(fragment, cursor);
    if (offset < 0) return [];
    cursor = offset + fragment.length;
    const [x, y] = viewport.convertToViewportPoint(i.transform[4], i.transform[5]);
    return [{ offset, x: x / canvas.width, y: y / canvas.height }];
  });
  const rectangles = [];
  const points = rendu.imageCoordinates ?? page.imageCoordinates ?? [];
  for (let i = 0; i + 5 < points.length; i += 6) {
    const [x, y, a, b, c, d] = points.slice(i, i + 6);
    rectangles.push([Math.min(x, a, c, a + c - x), Math.min(y, b, d, b + d - y),
      Math.max(x, a, c, a + c - x), Math.max(y, b, d, b + d - y)]);
  }
  const valides = rectangles.filter(([l, t, r, b]) => r - l >= .08 && b - t >= .065)
    .filter((r, i, all) => all.findIndex(a => a.every((x, j) => Math.abs(x - r[j]) < .012)) === i);
  // Un PDF peut stocker la même planche en bandes. Une suite de bandes larges et alignées
  // qui couvre l'essentiel de la page se lit comme une seule page, y compris ses marges.
  const bandes = valides.filter(([l, , r]) => r - l >= .58).sort((a, b) => a[1] - b[1]);
  const planche = bandes.some(([gauche, haut, droite, bas], i) => {
    for (const [l, t, r, b] of bandes.slice(i + 1)) {
      if (t > bas + .035) break;
      if (Math.abs(l - gauche) <= .09 && Math.abs(r - droite) <= .09) bas = Math.max(bas, b);
    }
    return bas - haut >= .72;
  });
  if (planche) return pageEntiere(lines[0]?.offset);
  const bboxes = page.recordedBBoxes;
  const ops = bboxes && (await page.getOperatorList()).fnArray;
  const used = new Set();
  const figures = [];
  const near = lines.filter(a => !captions.some(m => a.offset >= m.index && a.offset < m.index + m[0].length));
  async function ajouter(rect, caption) {
    const [l, t, r, b] = rect;
    const x = Math.max(0, Math.floor(l * canvas.width)), y = Math.max(0, Math.floor(t * canvas.height));
    const width = Math.min(canvas.width - x, Math.ceil(r * canvas.width) - x);
    const height = Math.min(canvas.height - y, Math.ceil(b * canvas.height) - y);
    if (width < 10 || height < 10) return;
    const crop = Object.assign(el('canvas'), { width, height });
    crop.getContext('2d').drawImage(canvas, x, y, width, height, 0, 0, width, height);
    const before = near.filter(a => a.y <= t).sort((a, b) => b.y - a.y)[0];
    const beside = near.filter(a => a.x < l && a.y >= t && a.y <= b).sort((a, b) => a.y - b.y)[0];
    const reference = caption && [...texte.matchAll(/(?:fig(?:ure)?\.?|schéma|illustration)\s+([\w.-]+)/giu)]
      .find(m => m[1].replace(/[.:]+$/, '').toLowerCase() === caption[2].replace(/[.:]+$/, '').toLowerCase()
        && !captions.some(c => m.index >= c.index && m.index < c.index + c[0].length));
    figures.push({ offset: reference?.index ?? beside?.offset ?? before?.offset ?? near[0]?.offset ?? 0,
      caption: caption?.[1].trim(), src: await cahierImage(crop), width, height });
  }
  for (const caption of captions) {
    const line = lines.find(a => a.offset >= caption.index && a.offset < caption.index + caption[0].length);
    if (!line) continue;
    const candidate = valides.filter(r => !used.has(r) && (Math.abs(line.y - r[3]) < .12 || Math.abs(line.y - r[1]) < .07))
      .sort((a, b) => Math.abs(line.y - a[3]) - Math.abs(line.y - b[3]))[0];
    if (candidate) { used.add(candidate); await ajouter(candidate, caption); continue; }
    // Un schéma vectoriel légendé peut être formé de plusieurs tracés. On recadre l'union près de la légende.
    if (!ops) continue;
    const paths = [];
    for (let i = 0; i < bboxes.length; i++) {
      if (ops[i] !== lib.OPS.constructPath || bboxes.isEmpty(i)) continue;
      const r = [bboxes.minX(i), bboxes.minY(i), bboxes.maxX(i), bboxes.maxY(i)];
      if (r[1] >= Math.max(0, line.y - .3) && r[3] < line.y - .006 && r[3] > line.y - .25 && r[2] - r[0] < .92) paths.push(r);
    }
    if (!paths.length) continue;
    const union = [Math.min(...paths.map(r => r[0])), Math.min(...paths.map(r => r[1])),
      Math.max(...paths.map(r => r[2])), Math.max(...paths.map(r => r[3]))];
    if (union[2] - union[0] >= .08 && union[3] - union[1] >= .065) await ajouter(union, caption);
  }
  for (const rect of valides) if (!used.has(rect)) await ajouter(rect);
  if (!figures.length && !points.length && matchMedia('(max-width: 727px)').matches) {
    const { paintImageXObject, paintImageXObjectRepeat, paintInlineImageXObject, paintInlineImageXObjectGroup } = lib.OPS;
    const raster = [paintImageXObject, paintImageXObjectRepeat, paintInlineImageXObject, paintInlineImageXObjectGroup];
    const operations = ops ?? (await page.getOperatorList()).fnArray;
    if (operations.some(op => raster.includes(op))) return pageEntiere(lines[0]?.offset);
  }
  // Des morceaux raster non légendés sur la même page peuvent appartenir à un même document.
  if (valides.length > 1) for (const figure of figures) if (!figure.caption) figure.pleinePage = true;
  return { figures, page: imagePage };
}

function cahierVisionneuse({ image, label, reader, origine, panneau, source, pageOriginale, lienOriginal }) {
  const position = () => origine.getBoundingClientRect().top - reader.getBoundingClientRect().top;
  const ancrage = position();
  const d = el('dialog', 'cahier-visionneuse');
  d.ariaLabel = label;
  let fermeture = false;
  const mouvement = matchMedia('(prefers-reduced-motion: reduce)');
  const close = button('ghost cahier-image-close', '×', () => {
    if (fermeture) return;
    fermeture = true;
    if (mouvement.matches) return d.close();
    d.classList.add('cahier-visionneuse-ferme');
    d.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(5px) scale(.993)' }],
      { duration: 120, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}).then(() => d.close());
  });
  close.ariaLabel = 'Fermer la visionneuse';
  close.autofocus = true;

  let niveau = 100;
  const lap = el('div', 'cahier-image-scroll');
  lap.tabIndex = 0;
  lap.ariaLabel = 'Image du PDF';
  const stage = el('div', 'cahier-image-stage');
  const img = Object.assign(el('img'), { alt: label, draggable: false, width: 0, height: 0 });
  stage.append(img);
  lap.append(stage);

  function dimensionner() {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const marge = 24; // Deux marges de 12 px autour de l'image, définies sur la scène.
    const fit = Math.max(0, Math.min((lap.clientWidth - marge) / img.naturalWidth,
      (lap.clientHeight - marge) / img.naturalHeight));
    img.width = Math.floor(img.naturalWidth * fit * niveau / 100);
    img.height = Math.floor(img.naturalHeight * fit * niveau / 100);
  }
  const resize = new ResizeObserver(dimensionner);
  img.addEventListener('load', () => {
    dimensionner();
    if (!mouvement.matches) img.animate([{ opacity: .25, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }],
      { duration: 200, easing: 'ease-out' });
  });
  function afficherZoom(n) {
    const avant = img.getBoundingClientRect(), cadre = lap.getBoundingClientRect();
    const x = (cadre.left + lap.clientWidth / 2 - avant.left) / (avant.width || 1);
    const y = (cadre.top + lap.clientHeight / 2 - avant.top) / (avant.height || 1);
    niveau = n;
    lap.classList.toggle('agrandie', n > 100);
    dimensionner();
    const apres = img.getBoundingClientRect();
    if (n === 100) lap.scrollTo(0, 0);
    else lap.scrollBy(apres.left + apres.width * x - cadre.left - lap.clientWidth / 2,
      apres.top + apres.height * y - cadre.top - lap.clientHeight / 2);
    reduire.disabled = n === 100;
    agrandir.disabled = n === 200;
    niveauZoom.textContent = n === 100 ? 'Vue ajustée' : n + ' %';
    if (!mouvement.matches) img.animate([{ opacity: .72 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
  }
  const reduire = button('ghost', '−', () => afficherZoom(niveau - 50));
  reduire.ariaLabel = 'Réduire le zoom';
  const ajuster = button('ghost', 'Ajuster', () => afficherZoom(100));
  const agrandir = button('ghost', '+', () => afficherZoom(niveau + 50));
  agrandir.ariaLabel = 'Zoomer';
  const niveauZoom = el('span', 'visually-hidden', 'Vue ajustée');
  niveauZoom.setAttribute('role', 'status');
  reduire.disabled = true;

  let glisse;
  lap.addEventListener('pointerdown', e => {
    if (niveau === 100 || e.pointerType !== 'mouse' || e.button !== 0) return;
    glisse = { id: e.pointerId, x: e.clientX, y: e.clientY, gauche: lap.scrollLeft, haut: lap.scrollTop };
    lap.setPointerCapture(e.pointerId);
    lap.classList.add('cahier-image-glisse');
    e.preventDefault();
    lap.focus({ preventScroll: true });
  });
  lap.addEventListener('pointermove', e => {
    if (glisse?.id !== e.pointerId) return;
    lap.scrollTo(glisse.gauche - e.clientX + glisse.x, glisse.haut - e.clientY + glisse.y);
  });
  lap.addEventListener('lostpointercapture', () => {
    glisse = null;
    lap.classList.remove('cahier-image-glisse');
  });

  const titre = el('div', 'cahier-image-tools');
  titre.append(el('strong', '', label), close);
  const pied = el('div', 'cahier-image-footer');
  const zoom = el('div', 'cahier-image-zoom');
  zoom.append(reduire, ajuster, agrandir, niveauZoom);
  const lienPdf = () => {
    const lien = el('a', 'link', 'Voir le PDF original');
    Object.assign(lien, { href: lienOriginal, target: '_blank', rel: 'noopener' });
    return lien;
  };
  pied.append(el('span', 'cahier-image-source', source), zoom);
  if (pageOriginale) {
    const voir = button('link', 'Voir la page originale', async () => {
      voir.disabled = true;
      let src;
      try { src = await pageOriginale(); }
      catch {
        if (lienOriginal && d.open) {
          const lien = lienPdf();
          voir.replaceWith(lien);
          lien.focus({ preventScroll: true });
        } else voir.disabled = false;
        return;
      }
      if (!d.open) return;
      img.src = src;
      afficherZoom(100);
      const suivant = lienOriginal ? lienPdf() : ajuster;
      if (lienOriginal) voir.replaceWith(suivant);
      else voir.remove();
      suivant.focus({ preventScroll: true });
    });
    pied.append(voir);
  } else if (lienOriginal) pied.append(lienPdf());

  d.append(titre, lap, pied);
  d.addEventListener('cancel', e => { e.preventDefault(); close.click(); });
  d.addEventListener('close', () => {
    resize.disconnect();
    d.remove();
    if (!origine.isConnected) return;
    origine.focus({ preventScroll: true });
    reader.scrollTop += position() - ancrage;
  }, { once: true });
  img.src = image;
  panneau.append(d);
  d.showModal();
  resize.observe(lap);
}

async function cahierReadPdf(file, onProgress, signal) {
  const lib = await cahierPdfLib();
  const bytes = await file.arrayBuffer();
  signal.throwIfAborted();
  const task = lib.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, enableXfa: false });
  const abort = () => { void task.destroy().catch(() => {}); };
  signal.addEventListener('abort', abort);
  let retained = false;
  try {
    let pdf;
    try { pdf = await task.promise; } catch (e) {
      if (signal.aborted) throw e;
      throw cahierUserError(renzviT(e?.name === 'PasswordException' ? 'pdfPassword' : 'pdfUnreadable'));
    }
    if (pdf.numPages > CAHIER.pdfPages) throw cahierUserError(renzviT('pdfTooManyPages', pdf.numPages, CAHIER.pdfPages));
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      if (signal.aborted) throw new DOMException('Import annulé', 'AbortError');
      onProgress(n, pdf.numPages);
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      pages.push(cahierClean(content.items.map(i => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join('')));
      page.cleanup();
    }
    const outline = [];
    for (const item of listOf(await pdf.getOutline().catch(() => null)).slice(0, CAHIER.chapters)) {
      try {
        const dest = typeof item.dest === 'string' ? await pdf.getDestination(item.dest) : item.dest;
        if (!Array.isArray(dest)) continue;
        outline.push({ title: item.title, page: Number.isInteger(dest[0]) ? dest[0] : await pdf.getPageIndex(dest[0]) });
      } catch {}
    }
    signal.throwIfAborted();
    retained = true;
    return { pages, outline, pdf: { lib, task } };
  } finally {
    signal.removeEventListener('abort', abort);
    if (!retained && !signal.aborted) abort();
  }
}

const CAHIER_LIMITS = { gratuit: 1, pro: 10, worker: Infinity };

// Le nombre de cours Worker peut dépasser le nombre de lignes renvoyées par l'API en une fois.
async function cahierLoadCourses(sb, fields) {
  const rows = [], pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await sb.from('study_courses').select(fields).order('created_at').order('id').range(from, from + pageSize - 1);
    if (error) return { error };
    rows.push(...data);
    if (data.length < pageSize) return { data: rows };
  }
}

function cahierWidget({ body, meta, data, save, user, sb, apercu, peer }) {
  const box = body.closest('.widget');
  const store = sb.storage.from('cours');
  const pathOf = (course, name) => `${user.id}/${course.id}/${name}`;
  const originalName = course => course.kind === 'pdf' ? 'original.pdf' : 'original.txt';
  let courses = [], state = 'loading', mode = 'read', chapterIndex = 0, query = '';
  let gone = false, job = null, importDialog = null, saveTimer, searchTimer, lastPick = null, armed = null, lastSel = null, cardDraft = null, explainSel = null;
  const texts = new Map();
  const readerPages = new WeakMap();
  let pdfOriginal, watchFigures;
  let lectureOccupeeJusqua = 0;
  const signalerInteraction = () => { lectureOccupeeJusqua = performance.now() + 130; };
  box.addEventListener('pointerdown', signalerInteraction, { passive: true });
  const fermerPdf = () => {
    const old = pdfOriginal;
    pdfOriginal = null;
    if (!old) return;
    if (old.url) URL.revokeObjectURL(old.url);
    old.load?.then(({ task }) => task.destroy()).catch(() => {});
  };
  function pdfDuCours(c, original, loaded) {
    if (pdfOriginal?.course === c.id) return pdfOriginal;
    fermerPdf();
    const file = original ? Promise.resolve(original) : store.download(pathOf(c, 'original.pdf')).then(({ data, error }) => {
      if (error || !data) throw new Error('PDF original indisponible');
      return data;
    });
    return pdfOriginal = { course: c.id, pages: new Map(), file, load: loaded && Promise.resolve(loaded) };
  }
  function pagePdf(c, index, texte, pause) {
    const doc = pdfDuCours(c);
    doc.load ??= (async () => {
      const [lib, blob] = await Promise.all([cahierPdfLib(), doc.file]);
      const task = lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false, enableXfa: false });
      return { lib, task };
    })();
    if (!doc.pages.has(index)) {
      if (doc.pages.size >= 6) doc.pages.delete(doc.pages.keys().next().value);
      const entry = { prioritaire: !pause };
      entry.result = doc.load.then(async ({ lib, task }) => {
        const pdf = await task.promise;
        const page = await pdf.getPage(index + 1);
        try { return await cahierFigures(page, lib, texte, pause && (() => pause(() => entry.prioritaire))); }
        finally { page.cleanup(); }
      });
      doc.pages.set(index, entry);
      entry.result.catch(() => { if (doc.pages.get(index) === entry) doc.pages.delete(index); });
    }
    const entry = doc.pages.get(index);
    if (!pause) entry.prioritaire = true;
    return entry.result;
  }
  async function lienPdfOriginal(c, index) {
    const doc = pdfDuCours(c);
    const file = await doc.file;
    if (pdfOriginal !== doc) return null;
    return (doc.url ??= URL.createObjectURL(file)) + '#page=' + (index + 1);
  }
  function lienPage(c, index, texte, reader) {
    const btn = button('link cahier-page-originale', 'Voir la page originale', async () => {
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      try {
        const rendered = await pagePdf(c, index, texte);
        const [lienOriginal, image] = await Promise.all([lienPdfOriginal(c, index), rendered.page()]);
        if (btn.isConnected) cahierVisionneuse({ image, label: `Page ${index + 1} du PDF original`,
          reader, origine: btn, panneau: box, source: `Page ${index + 1}`, lienOriginal });
      } catch {
        try {
          const href = await lienPdfOriginal(c, index);
          if (!btn.isConnected || !href) return;
          const a = el('a', 'link cahier-page-originale', `Ouvrir le PDF original · page ${index + 1}`);
          Object.assign(a, { href, target: '_blank', rel: 'noopener' });
          btn.replaceWith(a);
          a.focus({ preventScroll: true });
        } catch {
          say("Le PDF original n'a pas pu s'ouvrir. Vérifie ta connexion.", true);
          if (pdfOriginal?.course === c.id) fermerPdf();
        }
      } finally {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
      }
    });
    return btn;
  }
  let current = typeof data?.course === 'string' ? data.course : null;
  const positions = saved => Object.fromEntries(Object.entries(saved?.at ?? {})
    .filter(([, v]) => typeof v?.chapter === 'string' && Number.isFinite(v?.y)).slice(-CAHIER.positions));
  let at = positions(data);
  if (current && typeof data?.chapter === 'string' && at[current]?.chapter !== data.chapter) {
    at[current] = { chapter: data.chapter, y: 0 };
  }
  const course = () => courses.find(c => c.id === current);
  const persist = () => {
    for (const id of Object.keys(at)) if (!courses.some(c => c.id === id)) delete at[id];
    save({ course: current ?? null, at: { ...at } });
  };
  let saveAfter = 0;
  function saveReadingPosition() {
    const remaining = saveAfter - performance.now();
    if (remaining > 0) {
      saveTimer = setTimeout(saveReadingPosition, remaining);
      return;
    }
    saveTimer = null;
    persist();
  }

  const bar = el('div', 'cahier-bar');
  const pick = Object.assign(el('select', 'cahier-pick'), { ariaLabel: 'Cours' });
  const importBtn = button('ghost', renzviT('importCourse'), () => openImport());
  const grow = button('ghost', 'Agrandir', () => expand(!box.classList.contains('cahier-open')));
  bar.append(pick, importBtn, grow);
  const nav = el('div', 'cahier-nav');
  const chapterPick = Object.assign(el('select', 'cahier-pick'), { ariaLabel: 'Chapitre' });
  const prev = button('ghost cahier-step', '‹', () => openChapter(chapterIndex - 1));
  prev.ariaLabel = 'Chapitre précédent';
  const next = button('ghost cahier-step', '›', () => openChapter(chapterIndex + 1));
  next.ariaLabel = 'Chapitre suivant';
  const search = Object.assign(el('input', 'cahier-search'), { type: 'search', placeholder: 'Chercher dans le cours', ariaLabel: 'Chercher dans le cours', autocomplete: 'off', maxLength: 80 });
  nav.append(chapterPick, prev, next, search);
  const cardBar = el('div', 'cahier-cardbar');
  cardBar.append(el('span', 'zone', 'Avec la sélection :'), button('link', 'Créer une carte', () => makeCard('qa')), button('link', 'Masquer ces mots', () => makeCard('trou')), button('link', 'Expliquer (IA)', () => {
    if (!lastSel) return;
    explainSel = lastSel;
    mode = 'explain';
    cardBar.hidden = true;
    draw();
  }));
  cardBar.hidden = true;
  const view = el('div', 'cahier-view');
  const note = el('p', 'zone cahier-note');
  note.setAttribute('role', 'status');
  const tools = el('div', 'cahier-tools');
  const subjectBtn = button('link', renzviT('editCourseSubject'), () => { mode = 'subject'; draw(); });
  const editBtn = button('link', 'Modifier les chapitres', () => { mode = mode === 'edit' ? 'read' : 'edit'; draw(); });
  const originalBtn = button('link', "Télécharger l'original", downloadOriginal);
  const removeBtn = button('link cahier-danger', 'Supprimer ce cours', removeCourse);
  const iaBtn = button('link', 'IA : cartes et résumé du chapitre', () => { if (mode !== 'ia' && window.renzviVerrou?.('L’IA')) return; mode = mode === 'ia' ? 'read' : 'ia'; say(''); draw(); });
  // Une page d'un PDF devient un schéma à légendes cachées (widget Schémas, en préparation).
  const schemaBtn = button('link', 'Faire un schéma de cette page', () => {
    const c = course(), reader = view.querySelector('.cahier-text');
    if (!c || !reader) return;
    const top = reader.getBoundingClientRect().top;
    const block = [...reader.querySelectorAll('.cahier-block')].find(b => b.getBoundingClientRect().bottom > top + 8);
    const d = { course: c.id, page: block ? +block.dataset.page : c.chapters[chapterIndex].page, title: c.title, deck: c.subject, found: false };
    document.dispatchEvent(new CustomEvent('renzvi:schema', { detail: d }));
    say(d.found ? `Page ${d.page + 1} envoyée au widget Schémas.` : 'Ajoute le widget Schémas à ton écran pour faire un schéma de cette page.', !d.found);
    // Le widget Schémas est sur le tableau, derrière le carnet : on referme le carnet pour qu'il se voie.
    if (d.found && box.classList.contains('cahier-open')) expand(false);
  });
  tools.append(iaBtn, schemaBtn, editBtn, subjectBtn, originalBtn, removeBtn);
  // Widget fermé : un livre ouvert (maquette de Damien, 17 nov.). Le cours à gauche, mes notes à droite, « Ouvrir le
  // cahier » en bas. Le lecteur reste dessous, caché : le carnet l'ouvre tel quel. Scan, erreurs : l'interface
  // habituelle revient.
  const livre = el('div', 'cahier-livre');
  const addBtn = button('zoom cahier-add', '', () => openImport());
  addBtn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.200"/><path d="M8 5.200v5.600M5.200 8h5.600"/></svg>';
  addBtn.ariaLabel = renzviT('importCourse');
  meta?.after(addBtn);
  body.append(bar, nav, cardBar, livre, view, note, tools);

  const say = (text, bad = false) => { note.textContent = text; note.classList.toggle('msg', bad); };

  // Agrandi, le Cahier devient un carnet (carnet.js) : même widget, même lecteur, avec chapitres, annotations et signets
  // autour. Le plein écran du navigateur n'est pas utilisé. Réduire rend le widget compact tel qu'il était.
  const carnet = window.cahierCarnet?.({
    box, body, view, sb, user,
    course, courses: () => courses, chapter: () => chapterIndex,
    openCourse: id => { say(''); openCourse(id); }, openChapter, loadText,
    selection: () => selectionRange(),
    reveal: r => reveal(r, true),
    search: text => { search.value = text; search.oninput(); },
    tools: () => [importBtn, iaBtn, schemaBtn, editBtn, subjectBtn, originalBtn, removeBtn],
    makeCard,
    explain: () => { if (!lastSel || window.renzviVerrou?.('L’IA')) return; explainSel = lastSel; mode = 'explain'; draw(); },
    // Ouvert depuis l'espace Study (data.retour) : le bouton dit d'où l'on vient et y ramène.
    retour: data?.retour?.label ?? null,
    close: closeReader,
  }) ?? null;
  // Ouvrir et réduire en glissant depuis la place du widget (comme la vue agrandie des autres widgets), pas d'un coup.
  // Transform seulement ; rien en mouvement réduit.
  let glisse = null, anchor = null, inerted = [], chatInerte = null;
  function expand(open) {
    if (open === box.classList.contains('cahier-open')) return;
    if (open && (box.closest('[inert]') || document.body.classList.contains('cahier-lock'))) return;
    const from = box.getBoundingClientRect();
    glisse?.cancel();
    box.classList.toggle('cahier-open', open);
    document.body.classList.toggle('cahier-lock', open);
    if (open) {
      // Le verre ne doit échantillonner que le fond d'écran, y compris quand Study reste monté derrière.
      anchor = document.createComment('Cahier');
      box.before(anchor);
      document.body.append(box);
      const chat = document.getElementById('renzvi-chat');
      if (chat?.inert) { chatInerte = chat; chat.inert = false; }
      inerted = [...document.body.children].filter(n => n !== box && !n.inert && !n.matches('#wall,#renzvi-chat,script,style,link,dialog,[popover]'));
      for (const n of inerted) n.inert = true;
    } else {
      anchor.replaceWith(box);
      anchor = null;
      for (const n of inerted) n.inert = false;
      inerted = [];
      if (chatInerte) { chatInerte.inert = true; chatInerte = null; }
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; persist(); }
    }
    grow.textContent = open ? 'Réduire' : 'Agrandir';
    // Retour du carnet : le livre relit les notes et surlignages qui viennent peut-être de changer.
    const c = course();
    if (!open && c && box.classList.contains('cahier-livre-on')) { livreData.delete(c.id); loadText(c).then(t => { if (course() === c && !box.classList.contains('cahier-open')) drawLivre(c, t); }, () => {}); }
    grow.setAttribute('aria-pressed', open);
    carnet?.open(open);
    // Le lecteur était caché derrière le livre : on lui rend la dernière position de lecture gardée.
    const lu = c && at[c.id], r = open && view.querySelector('.cahier-text');
    if (r && lu?.y && lu.chapter === c.chapters[chapterIndex]?.id) r.scrollTop = lu.y;
    const to = box.getBoundingClientRect();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !from.width || !to.width || !box.animate) return;
    box.style.zIndex = '61';
    const animation = glisse = box.animate([
      { transformOrigin: '0 0', transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})` },
      { transformOrigin: '0 0', transform: 'none' },
    ], { duration: open ? 380 : 320, easing: 'cubic-bezier(.22,1,.36,1)' });
    animation.finished.catch(() => {}).finally(() => {
      if (glisse === animation) { box.style.zIndex = ''; glisse = null; }
    });
  }
  function closeReader() {
    expand(false);
    if (data?.retour?.apres) { persist(); data.retour.apres(); }
    else focusOpen();
  }
  const onKey = e => {
    if (e.key !== 'Escape' || importDialog?.open || !box.classList.contains('cahier-open')) return;
    if (e.target.closest?.('dialog[open], #renzvi-chat')) return;
    e.stopPropagation();
    if (!carnet?.escape()) closeReader();
  };
  // Aller à un passage (résultat de recherche, annotation, signet) : son chapitre s'ouvre, le passage vient en vue.
  function reveal(r, brief = false) {
    const c = course();
    if (!c) return;
    chapterIndex = cahierChapterAt(c.chapters, r.page, r.offset);
    query = search.value = '';
    at[c.id] = { chapter: c.chapters[chapterIndex].id, y: 0 };
    mode = 'read';
    draw();
    loadText(c).then(async t => {
      if (course() !== c || query) return;
      await drawReader(c, t, r);
      // Le repère d'arrivée s'efface seul : il ne doit pas se confondre avec un surlignage gardé.
      if (brief) setTimeout(() => { if (!query) window.CSS?.highlights?.delete('cahier'); }, 1800);
    }, () => {});
    persist();
  }
  document.addEventListener('keydown', onKey); // sur la page : le focus peut tomber hors du widget (bouton retiré après une réponse)
  // Garde le dernier endroit choisi dans le texte : toucher un bouton sur téléphone peut effacer la sélection.
  // Une sélection non vide propose d'en faire une carte ; elle reste proposée tant que le texte affiché ne change pas.
  let passageZvi = null;
  const onSelect = () => {
    const p = selectionPos();
    if (p) lastPick = p;
    const r = selectionRange();
    if (r) {
      lastSel = { ...r, cours: current, chapitre: course()?.chapters[chapterIndex]?.id };
      passageZvi = lastSel;
      cardBar.hidden = mode !== 'read';
    } else if (!document.activeElement?.closest('#renzvi-chat')) passageZvi = null;
  };
  document.addEventListener('selectionchange', onSelect);

  async function loadCourses() {
    state = 'loading';
    draw();
    const { data: rows, error } = await cahierLoadCourses(sb, 'id,subject,title,kind,file_name,file_size,page_count,text_chars,chapters');
    if (gone) return;
    if (error) { state = 'error'; draw(); return; }
    courses = rows.map(r => ({ ...r, chapters: listOf(r.chapters).length ? listOf(r.chapters) : [{ id: 'tout', title: 'Tout le cours', page: 0, offset: 0 }] }));
    state = 'ready';
    if (!course()) current = courses.at(-1)?.id ?? null;
    openCourse(current, false);
    // « Ouvrir le cahier » depuis l'espace Study : le carnet s'ouvre tout de suite, sur le chapitre choisi.
    if (data?.importer) openImport({}, data.retour?.apres);
    else if (data?.retour && course()) expand(true);
    if (data?.passage && data.passage.course === course()?.id) reveal(data.passage, true);
  }

  function loadText(c) {
    if (texts.has(c.id)) return texts.get(c.id);
    const promise = (async () => {
      const { data: blob, error } = await store.download(pathOf(c, 'texte.json'));
      if (error || !blob) throw new Error('texte absent');
      const data = JSON.parse(await blob.text());
      const pages = listOf(data?.pages).filter(p => typeof p === 'string');
      if (!pages.length) throw new Error('texte vide');
      c.chapters = cahierTidy(c.chapters, pages);
      return { pages, folded: null, drive: data?.drive };
    })();
    texts.set(c.id, promise);
    promise.catch(() => texts.delete(c.id));
    return promise;
  }

  function openCourse(id, remember = true) {
    current = id;
    const c = course();
    query = search.value = '';
    chapterIndex = c ? Math.max(0, c.chapters.findIndex(ch => ch.id === at[c.id]?.chapter)) : 0;
    mode = 'read';
    draw();
    if (remember) persist();
  }
  function openChapter(index) {
    const c = course();
    if (!c || index < 0 || index >= c.chapters.length) return;
    chapterIndex = index;
    query = search.value = '';
    at[c.id] = { chapter: c.chapters[index].id, y: 0 };
    draw();
    persist();
  }

  // Le focus revient sur « Ouvrir le cahier » (ou Agrandir quand le livre n'est pas affiché).
  const focusOpen = () => (box.classList.contains('cahier-livre-on') ? livre.querySelector('.cahier-livre-open') : grow)?.focus();
  const livreData = new Map(); // course id → promesse { marks, notes }, relue après chaque passage par le carnet
  function livreMarks(c) {
    if (!livreData.has(c.id)) livreData.set(c.id, Promise.all([
      sb.from('study_annotations').select('kind,page,pos,length,quote,surligne,note').eq('course_id', c.id).then(r => listOf(r.data), () => []),
      sb.from('study_notes').select('chapter_id,body').eq('course_id', c.id).then(r => listOf(r.data), () => []),
    ]).then(([marks, notes]) => ({ marks, notes })));
    return livreData.get(c.id);
  }
  function setLivre(on) {
    box.classList.toggle('cahier-livre-on', on);
    livre.hidden = !on;
    addBtn.hidden = !on || !courses.length; // ⊕ seulement sur le livre : ailleurs, « Importer un cours » est déjà là
  }
  // Une page du livre : vide (des lignes), ou le début du chapitre, ou mes notes.
  function feuille(cls, ...kids) {
    const p = el('div', `cahier-feuille ${cls}`);
    p.append(...kids);
    return p;
  }
  const lignes = n => { const d = el('div', 'cahier-lignes'); d.setAttribute('aria-hidden', 'true'); for (let i = 0; i < n; i++) d.append(el('i', '')); return d; };
  const signet = () => { const i = el('span', 'cahier-ruban'); i.setAttribute('aria-hidden', 'true'); i.innerHTML = '<svg viewBox="0 0 18 26"><path d="M1 0v24.500l8-6 8 6V0"/></svg>'; return i; };
  function drawLivre(c, text) {
    const focused = livre.contains(document.activeElement); // redessiné sous le focus : il revient au même bouton
    const book = el('div', 'cahier-book');
    const foot = el('div', 'cahier-livre-foot');
    if (!c) {
      book.classList.add('cahier-book-vide');
      book.append(feuille('gauche', lignes(8)), feuille('droite', signet(), lignes(2)));
      const go = button('cahier-livre-open', renzviT('importCourse'), () => openImport());
      foot.append(el('span', '', renzviT('pdfOrText')), go);
      livre.replaceChildren(book, el('p', 'cahier-livre-mot', 'Tes cours, tes notes, ton cahier.'), foot);
      if (focused) go.focus();
      return;
    }
    const ch = c.chapters[chapterIndex];
    const pages = text?.pages ?? [];
    const parts = pages.length ? cahierSlices(pages, ch, c.chapters[chapterIndex + 1]) : [];
    const raw = parts.map(p => pages[p.page].slice(p.start, p.end)).join('\n');
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines[0] && cahierFold(lines[0]).endsWith(cahierFold(ch.title))) lines.shift();
    const corps = lines.filter(l => !l.startsWith('#')).join(' ').replace(/\s+/g, ' ');
    const debut = corps.length <= 140 ? corps
      : (corps.match(/^.{20,140}?[.!?…](?=\s)/)?.[0] ?? `${corps.slice(0, 140).replace(/\s+\S*$/, '')}…`);
    const titre = el('h3', 'cahier-livre-titre', ch.title);
    const gauche = feuille('gauche', titre, el('p', 'cahier-livre-matiere', ch.title === c.title ? cahierSubjectName(c.subject) : c.title), el('p', 'cahier-livre-texte', debut));
    const droite = feuille('droite', signet(), el('p', 'cahier-livre-notes', renzviT('myNotes')));
    const liste = el('ul', 'cahier-livre-liste');
    droite.append(liste, lignes(2));
    book.append(gauche, droite);
    const go = button('cahier-livre-open', renzviT('openNotebook'), () => expand(true));
    foot.append(el('span', '', renzviT('chapterPosition', chapterIndex + 1, c.chapters.length)), go);
    livre.replaceChildren(book, foot);
    if (focused) go.focus();
    // Un passage surligné et mes notes du chapitre, s'il y en a (rien n'est inventé sinon).
    livreMarks(c).then(({ marks, notes }) => {
      if (gone || course() !== c || !livre.contains(book)) return;
      const inCh = m => m.kind === 'passage' && cahierChapterAt(c.chapters, m.page, m.pos) === chapterIndex;
      const hl = marks.find(m => inCh(m) && m.surligne);
      if (hl) gauche.append(el('p', 'cahier-livre-texte', ''), Object.assign(el('mark', 'cahier-livre-marque', hl.quote.length > 90 ? `${hl.quote.slice(0, 88)}…` : hl.quote)));
      const court = t => (t.length > 60 ? `${t.slice(0, 58)}…` : t);
      const mine = [...notes.filter(n => n.chapter_id === ch.id).map(n => n.body), ...marks.filter(m => inCh(m) && m.note).map(m => m.note)];
      const preview = mine.map(t => t.trim().split('\n')[0]).filter(Boolean).slice(0, 2);
      liste.replaceChildren(...preview.map(t => el('li', '', court(t))));
    });
  }

  function draw() {
    const c = course();
    const ready = state === 'ready';
    if (pdfOriginal && pdfOriginal.course !== c?.id) fermerPdf();
    watchFigures?.disconnect();
    watchFigures = null;
    setLivre(false);
    if (state !== 'ready' || !c) expand(false);
    carnet?.sync();
    bar.hidden = !ready;
    pick.hidden = grow.hidden = !courses.length;
    nav.hidden = tools.hidden = !ready || !c;
    pick.replaceChildren(...[...new Set(courses.map(x => x.subject))].sort((a, b) => a.localeCompare(b, 'fr')).map(subject => {
      const group = Object.assign(el('optgroup'), { label: cahierSubjectName(subject) });
      group.append(...courses.filter(x => x.subject === subject).map(x => Object.assign(el('option', '', x.title), { value: x.id, selected: x.id === current })));
      return group;
    }));
    const count = courses.length === 1 ? renzviT('oneCourse') : renzviT('courseCount', courses.length);
    meta.textContent = ready && courses.length ? count : '';
    if (state === 'loading') return view.replaceChildren(el('p', 'empty system-message', 'Chargement de tes cours…'));
    if (state === 'error') {
      const retry = button('ghost system-message', 'Réessayer', loadCourses);
      return view.replaceChildren(el('p', 'msg', "Tes cours n'ont pas pu se charger."), retry);
    }
    if (!c) {
      const start = el('div', 'empty cahier-start');
      start.append(el('p', '', 'Importe un cours une fois : un PDF ou ton texte. Tu le retrouves ici, rangé par chapitres.'));
      drawLivre(null);
      setLivre(true);
      return view.replaceChildren(start);
    }
    chapterPick.replaceChildren(...c.chapters.map((ch, i) => Object.assign(el('option', '', ch.title), { value: i, selected: i === chapterIndex })));
    prev.disabled = chapterIndex === 0;
    next.disabled = chapterIndex === c.chapters.length - 1;
    editBtn.textContent = mode === 'edit' ? 'Terminer les chapitres' : 'Modifier les chapitres';
    editBtn.hidden = iaBtn.hidden = nav.hidden = !c.text_chars;
    schemaBtn.hidden = c.kind !== 'pdf' || !c.text_chars || !WIDGETS.some(w => w.id === 'schemas');
    prev.hidden = next.hidden = !c.text_chars || c.chapters.length < 2;
    meta.textContent = c.text_chars ? `Chapitre ${chapterIndex + 1} / ${c.chapters.length}` : '';
    if (mode === 'subject') return view.replaceChildren(subjectEditor(c));
    const showPreview = text => {
      if (mode !== 'read' || query) return;
      drawLivre(c, text);
      setLivre(true);
      meta.textContent = count;
    };
    if (!c.text_chars) {
      showPreview();
      return drawReader(c, { pages: Array.from({ length: c.page_count }, () => '') }).then(reader => {
        if (!reader?.isConnected) return;
        loadText(c).then(text => {
          const source = cahierDriveSource(text.drive);
          if (source && reader.isConnected) reader.prepend(source);
        }, () => {});
      });
    }
    view.replaceChildren(el('p', 'empty system-message', 'Ouverture du cours…'));
    loadText(c).then(text => {
      if (gone || course() !== c || mode === 'subject') return;
      if (query) drawResults(c, text); else drawReader(c, text);
      showPreview(text);
    }, () => {
      if (gone || course() !== c) return;
      const retry = button('ghost system-message', 'Réessayer', draw);
      view.replaceChildren(el('p', 'msg', "Ce cours n'a pas pu s'ouvrir. Vérifie ta connexion."), retry);
    });
  }

  async function drawReader(c, text, reveal) {
    const ch = c.chapters[chapterIndex];
    if (mode !== 'card' && mode !== 'explain') { lastSel = null; cardBar.hidden = true; }
    const reader = el('div', 'cahier-text');
    readerPages.set(reader, text.pages);
    reader.tabIndex = 0;
    reader.ariaLabel = `Texte du chapitre ${ch.title}`;
    if (c.text_chars) reader.append(Object.assign(el('h3', 'cahier-title', ch.title), { translate: false }));
    else reader.append(el('p', 'cahier-alert', "Ce PDF est un scan. Ses pages s’affichent ci-dessous."));
    const source = cahierDriveSource(text.drive);
    if (source) reader.append(source);
    const parts = cahierSlices(text.pages, ch, c.chapters[chapterIndex + 1]);
    // La ligne du titre est déjà affichée en tête : on ne la répète pas dans le texte.
    const first = parts[0], line = first && text.pages[first.page].slice(first.start).match(/^[ \t]*([^\n]*)\n?/);
    // « Chapitre 1 La cellule » répète aussi le titre « La cellule » : la ligne est retirée de la même façon.
    const ligne = line && cahierFold(line[1].replace(/^#+\s*/, '').replace(/\s+/g, ' ').trim()), titre = cahierFold(ch.title);
    if (ligne && (ligne === titre || (ligne.endsWith(titre) && /^(chapitre|partie|chap\.?)?\s*[\divxlc]+[\s.):—–-]*$/.test(ligne.slice(0, -titre.length).trim())))) first.start += line[0].length;
    const readerParts = [...parts];
    if (c.kind === 'pdf') {
      const next = c.chapters[chapterIndex + 1];
      const last = next ? next.page - (next.offset === 0 ? 1 : 0) : text.pages.length - 1;
      for (let p = ch.page; p <= last; p++) {
        if (!text.pages[p].trim() && !parts.some(s => s.page === p)) readerParts.push({ page: p, start: 0, end: 0 });
      }
      readerParts.sort((a, b) => a.page - b.page);
    }
    watchFigures?.disconnect();
    const pending = new Set();
    let rendering = false;
    const observer = watchFigures = c.kind === 'pdf' ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) pending.add(entry.target);
        else pending.delete(entry.target);
      }
      if (!rendering && pending.size) void renderFigures();
    }, { root: reader, rootMargin: '160px' }) : null;
    const attendreLectureCalme = async (prioritaire = () => false) => {
      // PDF.js rend ses pages par tranches. Le défilement et les appuis passent avant les aperçus.
      while (reader.isConnected && observer === watchFigures && !prioritaire()) {
        const attente = lectureOccupeeJusqua - performance.now();
        if (attente <= 0) return;
        await new Promise(resolve => setTimeout(resolve, attente));
      }
    };
    async function renderFigures() {
      rendering = true;
      while (pending.size) {
        await attendreLectureCalme();
        if (!reader.isConnected || observer !== watchFigures) break;
        const region = pending.values().next().value;
        if (!region) break;
        pending.delete(region);
        observer.unobserve(region);
        await region.afficherFigures();
      }
      rendering = false;
    }
    const progressive = observer && readerParts.length > 8 && mode === 'read' && !reveal && !at[c.id]?.y;
    let attached = false;
    const batch = document.createDocumentFragment();
    let deadline = performance.now() + 12;
    for (const [index, s] of readerParts.entries()) {
      // Laisse les clics et le rendu de l’interface passer entre les pages d'un long chapitre.
      if (observer && (performance.now() >= deadline || (progressive && index > 0 && index % 4 === 0))) {
        reader.append(batch);
        if (progressive && !attached) {
          view.replaceChildren(reader);
          attached = true;
        }
        await new Promise(resolve => setTimeout(resolve, 0));
        if (gone || observer !== watchFigures) return;
        deadline = performance.now() + 12;
      }
      const pageText = text.pages[s.page];
      const region = el('section', 'cahier-portion');
      const loadingPage = observer && !pageText.trim() ? el('p', 'zone', 'Chargement de la page…') : null;
      let planches;
      if (observer) {
        const heading = el('div', 'cahier-page-row');
        heading.append(el('span', 'cahier-page', `Page ${s.page + 1}`), lienPage(c, s.page, pageText, reader));
        region.append(heading);
        if (loadingPage) region.append(loadingPage);
      }
      const blocks = [];
      for (const b of cahierSousTitres(pageText, s.start, s.end)) {
        const contents = pageText.slice(b.start, b.end);
        const cuts = observer && !b.titre ? [...contents.matchAll(/\n[ \t]*\n|(?<=[.!?])\n(?=[A-ZÀ-ÖØ-Þ])/g)].map(m => m.index + m[0].length) : [];
        let begin = 0;
        for (const end of [...cuts, contents.length]) {
          if (end <= begin) continue;
          const block = el('div', b.titre ? 'cahier-block cahier-sous-titre' : 'cahier-block', contents.slice(begin, end));
          block.translate = false;
          Object.assign(block.dataset, { page: s.page, start: b.start + begin });
          region.append(block);
          if (!b.titre) blocks.push(block);
          begin = end;
        }
      }
      batch.append(region);
      if (!observer) continue;
      region.afficherFigures = async () => {
        try {
          const { figures, page } = await pagePdf(c, s.page, pageText, attendreLectureCalme);
          await attendreLectureCalme();
          if (!reader.isConnected || observer !== watchFigures || !figures.length) return;
          const lienOriginal = await lienPdfOriginal(c, s.page);
          if (!reader.isConnected || observer !== watchFigures) return;
          loadingPage?.remove();
          const groupes = new Map();
          for (const f of figures) {
            if (cahierChapterAt(c.chapters, s.page, f.offset) !== chapterIndex) continue;
            const block = blocks.find(a => +a.dataset.start <= f.offset && f.offset < +a.dataset.start + a.textContent.length) ?? blocks[0];
            const label = f.caption || (f.pleinePage ? (ch.title === 'Tout le cours' ? c.title : ch.title) : 'Illustration du cours');
            const source = 'Page ' + (s.page + 1);
            const thumb = button('cahier-figure-thumb', '', async () => {
              if (thumb.hasAttribute('aria-busy')) return;
              thumb.setAttribute('aria-busy', 'true');
              const image = f.pleinePage ? await page().catch(() => f.src) : f.src;
              thumb.removeAttribute('aria-busy');
              if (!thumb.isConnected) return;
              cahierVisionneuse({
                image, label, reader, origine: thumb, panneau: box, source,
                pageOriginale: f.pleinePage ? null : page, lienOriginal,
              });
            });
            thumb.ariaLabel = `Agrandir : ${label}`;
            thumb.append(Object.assign(el('img'), { src: f.src, alt: '', decoding: 'async', width: f.width, height: f.height }));
            const agrandir = el('span', 'cahier-figure-expand', '⤢');
            agrandir.ariaHidden = 'true';
            thumb.append(agrandir);
            const figure = el('figure', 'cahier-figure');
            const legende = el('figcaption');
            if (f.caption) legende.append(el('span', '', f.caption), ' · ');
            legende.append(el('span', 'cahier-figure-source', source));
            figure.append(thumb, legende);
            if (f.pleinePage) {
              if (!planches) {
                planches = el('div', 'cahier-planches');
                region.firstElementChild.after(planches);
              }
              planches.append(figure);
              continue;
            }
            if (!block) { region.append(figure); continue; }
            if (!groupes.has(block)) {
              const row = el('div', 'cahier-illustre');
              const rail = el('div', 'cahier-figures');
              block.before(row);
              row.append(block, rail);
              groupes.set(block, rail);
            }
            groupes.get(block).append(figure);
          }
        } catch {
          if (loadingPage) loadingPage.textContent = 'Aperçu indisponible. Tu peux ouvrir la page originale.';
        }
      };
      observer.observe(region);
    }
    reader.append(batch);
    if (c.text_chars && !parts.some(s => text.pages[s.page].slice(s.start, s.end).trim())) reader.append(el('p', 'empty', 'Ce chapitre est vide.'));
    const items = [reader];
    if (mode === 'edit') items.unshift(chapterEditor(c, text));
    if (mode === 'card' && cardDraft) items.unshift(cardPanel());
    const back = () => { mode = 'read'; explainSel = null; draw(); };
    if (mode === 'ia') items.unshift(iaPanneau({ sb, course: c, chapter: ch, pages: text.pages, parts, show: pos => show(reader, pos), close: back, say }));
    if (mode === 'explain' && explainSel) items.unshift(iaExplication({ sb, page: text.pages[explainSel.page], sel: explainSel, close: back }));
    if (!attached) view.replaceChildren(...items);
    reader.onscroll = () => {
      if (!reader.isConnected || !reader.clientHeight) return;
      signalerInteraction();
      const y = Math.round(reader.scrollTop);
      if (at[c.id]?.chapter === ch.id && at[c.id].y === y) return;
      delete at[c.id];
      at[c.id] = { chapter: ch.id, y };
      saveAfter = performance.now() + 800;
      saveTimer ??= setTimeout(saveReadingPosition, 800);
    };
    if (reveal) show(reader, reveal);
    else if (attached && reader.scrollTop) reader.onscroll();
    else if (at[c.id]?.chapter === ch.id) reader.scrollTop = at[c.id].y;
    carnet?.drawn(reader);
    return reader;
  }

  // Surligne un passage trouvé et le fait venir au tiers haut du texte.
  function show(reader, { page, offset, length }) {
    const range = carnetRange(reader, page, offset, length);
    if (!range) return;
    if (window.CSS?.highlights && window.Highlight) CSS.highlights.set('cahier', new Highlight(range));
    else { const s = getSelection(); s.removeAllRanges(); s.addRange(range); }
    // Longueur 0 = signet ou reprise : la ligne revient en haut, là où elle était quand on l'a gardée.
    // Mesurer sur un caractère : une position vide en début de ligne est placée par le navigateur au bout de la ligne d'avant.
    const mesure = range.cloneRange();
    if (!length) mesure.setEnd(range.startContainer, Math.min(range.startContainer.length, range.startOffset + 1));
    reader.scrollTop += mesure.getBoundingClientRect().top - reader.getBoundingClientRect().top - (length ? reader.clientHeight / 3 : 2);
  }

  function drawResults(c, text) {
    watchFigures?.disconnect();
    watchFigures = null;
    text.folded ??= text.pages.map(cahierFold);
    const found = cahierSearch(text.pages, text.folded, query, c.chapters);
    if (!found.length) return view.replaceChildren(el('p', 'empty', `Rien trouvé pour « ${query.trim()} ».`));
    const list = el('ul', 'rows cahier-results');
    list.ariaLabel = 'Résultats de la recherche';
    for (const r of found) {
      const li = el('li', 'row');
      const go = button('grow cahier-hit', '', () => reveal(r));
      const where = el('span', 'cahier-where', `${c.chapters[r.chapter].title}${c.kind === 'pdf' ? ` · page ${r.page + 1}` : ''}`);
      const snippet = el('span', 'cahier-snippet');
      snippet.append(r.before, el('mark', '', r.match), r.after);
      go.append(where, snippet);
      li.append(go);
      list.append(li);
    }
    view.replaceChildren(el('p', 'zone', found.length >= CAHIER.results ? `Les ${CAHIER.results} premiers passages` : plural(found.length, 'passage') + (found.length > 1 ? ' trouvés' : ' trouvé')), list);
  }

  function selectionPos() {
    const s = getSelection();
    if (!s?.rangeCount) return null;
    const r = s.getRangeAt(0);
    const node = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    const block = node?.closest?.('.cahier-block');
    if (!block || !view.contains(block)) return null;
    const pre = document.createRange();
    pre.setStart(block, 0);
    pre.setEnd(r.startContainer, r.startOffset);
    return { page: +block.dataset.page, offset: +block.dataset.start + pre.toString().length };
  }

  // Le passage sélectionné, limité au morceau de page où il commence.
  function selectionRange() {
    const s = getSelection();
    if (!s?.rangeCount || s.isCollapsed) return null;
    const r = s.getRangeAt(0);
    const blockOf = n => (n.nodeType === 1 ? n : n.parentElement)?.closest?.('.cahier-block');
    const block = blockOf(r.startContainer);
    if (!block || !view.contains(block)) return null;
    const pre = document.createRange();
    pre.setStart(block, 0);
    pre.setEnd(r.startContainer, r.startOffset);
    const start = pre.toString().length;
    const page = +block.dataset.page;
    const offset = +block.dataset.start + start;
    const endBlock = blockOf(r.endContainer);
    const reader = block.closest('.cahier-text');
    let end = +block.dataset.start + block.textContent.length;
    if (endBlock && +endBlock.dataset.page === page && reader.contains(endBlock)) {
      pre.setStart(endBlock, 0);
      pre.setEnd(r.endContainer, r.endOffset);
      end = +endBlock.dataset.start + pre.toString().length;
    }
    const pages = readerPages.get(reader);
    const text = pages?.[page].slice(offset, end);
    if (!text?.trim()) return null;
    return { page, offset, length: text.length, text };
  }

  // Question/réponse : le passage devient la réponse. Texte à trous : sa phrase, avec la sélection entre crochets.
  async function makeCard(kind) {
    const c = course(), s = lastSel;
    if (!c || !s) { say('Sélectionne un passage du cours, puis réessaie.', true); return; }
    const page = (await loadText(c)).pages[s.page];
    const card = { kind, deck: c.title.slice(0, CARTES.deck), course_id: c.id, src_page: s.page, src_offset: s.offset, src_length: s.length };
    if (kind === 'qa') Object.assign(card, { front: '', back: s.text.trim().slice(0, CARTES.back) });
    else {
      const a = s.offset, b = s.offset + s.length;
      let from = a, to = b;
      while (from > 0 && !/[.!?\n]/.test(page[from - 1]) && a - from < 300) from--;
      while (to < page.length && !/[.!?\n]/.test(page[to]) && to - b < 300) to++;
      if (/[.!?]/.test(page[to] ?? '')) to++;
      // Les crochets servent à masquer : ceux déjà dans le cours deviennent des parenthèses.
      const plain = t => t.replace(/\[/g, '(').replace(/\]/g, ')').replace(/\s+/g, ' ');
      const before = plain(page.slice(from, a)).trimStart().slice(-400), after = plain(page.slice(b, to)).trimEnd().slice(0, 400);
      Object.assign(card, cartesHoles(`${before}[${plain(page.slice(a, b)).trim().slice(0, 190)}]${after}`));
    }
    cardDraft = card;
    mode = 'card';
    cardBar.hidden = true;
    say('');
    draw();
  }

  function cardPanel() {
    const { form, focus } = cartesForm({
      sb, card: cardDraft, decks: [cardDraft.deck],
      close: saved => { cardDraft = null; mode = 'read'; draw(); if (saved) say('Carte créée. Tu la retrouves dans le widget Flashcards.'); },
    });
    const panel = el('div', 'cahier-edit');
    panel.append(form);
    requestAnimationFrame(focus);
    return panel;
  }

  async function saveChapters(c, chapters) {
    const before = c.chapters;
    c.chapters = chapters;
    const { error } = await sb.from('study_courses').update({ chapters, updated_at: new Date().toISOString() }).eq('id', c.id);
    if (gone) return false;
    if (error) { c.chapters = before; say("Le changement n'a pas été enregistré. Vérifie ta connexion et réessaie.", true); }
    else say('');
    return !error;
  }

  function chapterEditor(c, text) {
    const panel = el('div', 'cahier-edit');
    const cut = button('ghost', 'Nouveau chapitre ici', async () => {
      const pos = selectionPos() ?? lastPick;
      if (!pos) { say('Touche ou sélectionne dans le texte l’endroit où le chapitre commence, puis réessaie.', true); return; }
      const line = text.pages[pos.page].slice(pos.offset).split('\n')[0].trim();
      const id = crypto.randomUUID();
      const chapters = cahierTidy([...c.chapters, { id, title: line || 'Nouveau chapitre', ...pos }], text.pages);
      if (chapters.length === c.chapters.length) { say('Un chapitre commence déjà à cet endroit.', true); return; }
      if (await saveChapters(c, chapters)) { lastPick = null; chapterIndex = Math.max(0, chapters.findIndex(ch => ch.id === id)); draw(); }
    });
    cut.disabled = c.chapters.length >= CAHIER.chapters;
    const list = el('ul', 'rows cahier-chapters');
    list.ariaLabel = 'Chapitres';
    c.chapters.forEach((ch, i) => {
      const li = el('li', 'row');
      const title = Object.assign(el('input', 'cahier-rename'), { type: 'text', value: ch.title, maxLength: CAHIER.chapterTitle, ariaLabel: `Titre du chapitre ${i + 1}`, autocomplete: 'off' });
      title.onchange = async () => {
        const chapters = c.chapters.map(x => x.id === ch.id ? { ...x, title: title.value } : x);
        if (await saveChapters(c, cahierTidy(chapters, text.pages))) chapterPick.options[i].textContent = c.chapters[i].title;
      };
      // Retirer un chapitre ne retire aucun texte : il rejoint le chapitre d'avant.
      const remove = button('x', '×', async () => {
        if (await saveChapters(c, cahierTidy(c.chapters.filter(x => x.id !== ch.id), text.pages))) { chapterIndex = Math.min(chapterIndex, c.chapters.length - 1); draw(); }
      });
      remove.ariaLabel = `Retirer le chapitre ${ch.title}, son texte rejoint le précédent`;
      remove.hidden = c.chapters.length < 2;
      li.append(title, remove);
      list.append(li);
    });
    panel.append(cut, list);
    return panel;
  }

  function subjectEditor(c) {
    const form = el('form', 'cahier-edit cahier-subject-editor');
    const label = el('label', 'cahier-field', renzviT('courseSubject'));
    const input = Object.assign(el('input'), { type: 'text', maxLength: CAHIER.subject, autocomplete: 'off',
      value: c.subject === CAHIER_UNCLASSIFIED ? '' : c.subject, placeholder: renzviT('unclassified') });
    label.append(input);
    const actions = el('div', 'cahier-actions');
    const submit = Object.assign(el('button', 'primary', renzviT('save')), { type: 'submit' });
    const done = () => { mode = 'read'; say(''); draw(); };
    actions.append(submit, button('ghost', renzviT('cancel'), done));
    form.append(label, actions);
    form.onsubmit = async e => {
      e.preventDefault();
      if (submit.disabled) return;
      const subject = input.value.trim() || CAHIER_UNCLASSIFIED;
      if (subject === c.subject) return done();
      submit.disabled = true;
      const { error } = await sb.from('study_courses').update({ subject, updated_at: new Date().toISOString() }).eq('id', c.id);
      if (gone) return;
      submit.disabled = false;
      if (error) return say(renzviT('importSaveError'), true);
      c.subject = subject;
      if (course() === c) done();
      document.dispatchEvent(new CustomEvent('renzvi:cours', { detail: { classified: c } }));
    };
    queueMicrotask(() => input.focus({ preventScroll: true }));
    return form;
  }

  // Le guide peut préremplir un cours d'exemple. L'import attend toujours la confirmation de la personne.
  const onPrefill = e => {
    if (e.detail.found || state !== 'ready' || box.closest('[hidden],[inert]')) return;
    e.detail.found = true;
    openImport(e.detail);
  };
  document.addEventListener('renzvi:importer', onPrefill);
  const onClassified = e => {
    const changed = e.detail?.classified;
    const c = changed && courses.find(x => x.id === changed.id);
    if (!c || c === changed) return;
    c.subject = changed.subject;
    draw();
  };
  document.addEventListener('renzvi:cours', onClassified);

  function closeImport() {
    if (!importDialog) return;
    importDialog.close();
    importDialog.remove();
    importDialog = null;
  }

  function openImport(preset = {}, onCancel) {
    if (importDialog?.open) return;
    closeImport();
    const dialog = importDialog = el('dialog', 'glass cahier-import-dialog');
    const heading = Object.assign(el('h2', '', renzviT('importCourse')), { tabIndex: -1, autofocus: true });
    dialog.ariaLabel = heading.textContent;
    const form = el('form', 'cahier-import');
    form.noValidate = true;
    const title = Object.assign(el('input'), { type: 'text', maxLength: CAHIER.title, autocomplete: 'off', value: preset.title ?? '', required: true });
    const label = el('label', 'cahier-field', renzviT('courseName'));
    label.append(title);

    const file = Object.assign(el('input'), { type: 'file', hidden: true });
    const choose = button('ghost cahier-file', '', () => file.click());
    const chooseLabel = el('span');
    choose.append(window.renzviIcone('fichier'), chooseLabel);
    const drive = button('ghost cahier-file cahier-drive', '', chooseDrive);
    drive.title = renzviT('chooseDrive');
    drive.append(cahierDriveIcon(), el('span', '', drive.title));
    const choices = el('div', 'cahier-source-buttons');
    choices.append(choose, drive);
    const chosen = el('span', 'cahier-chosen');
    const fileRow = el('div', 'cahier-filerow');
    fileRow.setAttribute('aria-live', 'polite');
    fileRow.append(chosen);
    const source = el('div', 'cahier-source');
    const uid = crypto.randomUUID();
    const feedback = (key, role) => {
      const p = el('p', 'cahier-import-feedback');
      p.id = `cahier-import-${key}-${uid}`;
      p.setAttribute('role', role);
      return p;
    };
    const titleError = feedback('nom', 'alert'), sourceError = feedback('source', 'alert'), status = feedback('status', 'status');
    title.setAttribute('aria-describedby', titleError.id);
    choose.setAttribute('aria-describedby', sourceError.id);
    drive.setAttribute('aria-describedby', sourceError.id);
    const progress = Object.assign(el('progress', 'cahier-progress'), { hidden: true, max: 1, value: 0, ariaLabel: renzviT('importing') });
    const submit = Object.assign(el('button', 'primary', renzviT('import')), { type: 'submit' });
    const cancel = button('ghost', renzviT('cancel'), () => {
      if (cancel.disabled) return;
      if (job) { job.abort(); return; }
      selecting?.abort();
      closeImport();
      onCancel?.();
    });
    dialog.oncancel = e => { e.preventDefault(); cancel.click(); };
    dialog.onclose = () => {
      if (dialog.open) return;
      selecting?.abort();
      if (!cancel.disabled) job?.abort();
    };
    const actions = el('div', 'cahier-actions');
    actions.append(submit, cancel);
    let isText = false, paste = null, selectedDrive = null, selecting = null, picker = null;
    const config = Object.fromEntries(['client-id', 'api-key', 'project-number'].map(key => [key,
      document.querySelector(`meta[name="flowzvi-drive-${key}"]`)?.content]));
    const configured = Object.values(config).every(Boolean);
    const toggle = button('link cahier-import-toggle', '', () => setSource(!isText, true));
    const clear = (control, message) => { control?.removeAttribute('aria-invalid'); message.textContent = ''; };
    const report = (message, text, control) => {
      message.textContent = text;
      message.classList.add('msg');
      control?.setAttribute('aria-invalid', 'true');
      control?.focus();
    };
    function showFile() {
      const name = selectedDrive?.name ?? file.files[0]?.name ?? '';
      fileRow.hidden = !name;
      chosen.title = chosen.textContent = name;
      fileRow.replaceChildren(selectedDrive ? cahierDriveIcon() : window.renzviIcone('fichier'), chosen);
      if (selectedDrive) fileRow.append(el('span', 'visually-hidden', renzviT('driveSource')));
      chooseLabel.textContent = renzviT(isText ? 'chooseText' : 'choosePdf');
      drive.toggleAttribute('data-selected', Boolean(selectedDrive));
      if (!title.value.trim() && name) {
        const ext = isText ? /\.(txt|md)$/i : /\.pdf$/i;
        title.value = name.replace(ext, '').trim().slice(0, CAHIER.title);
        if (title.value) clear(title, titleError);
      }
    }
    async function prepareDrive() {
      drive.disabled = true;
      try {
        const api = await import('./drive-picker.js');
        await api.preparePicker();
        picker = api;
      } catch {
        if (dialog.open && !isText) report(sourceError, renzviT('driveUnavailable'));
      } finally { if (!job && !selecting) drive.disabled = false; }
    }
    async function chooseDrive() {
      if (!configured) return report(sourceError, renzviT('driveNotConfigured'), drive);
      if (!picker) return void prepareDrive();
      selecting = new AbortController();
      const signal = selecting.signal;
      const panel = {
        suspend() {
          // Picker monte sa propre fenêtre en dehors du dialog natif.
          dialog.close();
          dialog.hidden = true;
          dialog.show();
        },
        resume() {
          if (signal.aborted || gone || !dialog.open || !dialog.isConnected) return;
          dialog.close();
          dialog.hidden = false;
          dialog.showModal();
        },
      };
      for (const control of [drive, choose, submit, toggle]) control.disabled = true;
      status.classList.remove('msg');
      status.textContent = renzviT('driveOpening');
      try {
        const result = await picker.pickPdf({ clientId: config['client-id'], apiKey: config['api-key'],
          projectNumber: config['project-number'], locale: document.documentElement.lang.split('-')[0] }, signal, panel, CAHIER.pdfBytes);
        if (!result || signal.aborted || !dialog.open) return;
        file.value = '';
        selectedDrive = result;
        clear(choose, sourceError);
        clear(drive, sourceError);
        showFile();
      } catch (error) {
        if (!signal.aborted && dialog.open) report(sourceError, renzviT(...(error?.drive ?? ['driveUnavailable'])), drive);
      } finally {
        selecting = null;
        if (dialog.open && !dialog.hidden) {
          status.textContent = '';
          for (const control of [drive, choose, submit, toggle]) control.disabled = false;
          if (!signal.aborted) drive.focus({ preventScroll: true });
        }
      }
    }
    function setSource(text, focus = false) {
      isText = text;
      file.value = '';
      selectedDrive = null;
      drive.hidden = text;
      file.accept = text ? '.txt,.md,text/plain,text/markdown' : '.pdf,application/pdf';
      showFile();
      clear(choose, sourceError);
      clear(drive, sourceError);
      clear(paste, sourceError);
      status.textContent = '';
      toggle.textContent = renzviT(text ? 'importPdf' : 'pasteText');
      if (text && !paste) {
        paste = Object.assign(el('textarea', 'cahier-paste'), { ariaLabel: renzviT('courseText'),
          placeholder: renzviT('courseText'), maxLength: CAHIER.textBytes / 2, value: preset.text ?? '' });
        paste.setAttribute('aria-describedby', sourceError.id);
        paste.oninput = () => clear(paste, sourceError);
      }
      source.replaceChildren(...(text ? [paste] : []), choices, fileRow, file, sourceError);
      if (focus) (text ? paste : choose).focus({ preventScroll: true });
    }
    form.append(label, titleError, source, actions, progress, status, toggle);
    dialog.append(heading, form);
    setSource(Boolean(preset.text));
    title.oninput = () => clear(title, titleError);
    file.onchange = () => {
      if (file.files[0]) selectedDrive = null;
      showFile();
      clear(choose, sourceError);
      clear(drive, sourceError);
    };
    const setBusy = busy => {
      submit.textContent = renzviT(busy ? 'importing' : 'import');
      for (const input of [submit, title, file, choose, drive, toggle, paste].filter(Boolean)) input.disabled = busy;
      if (!busy) { cancel.disabled = false; progress.hidden = true; }
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (job || selecting) return;
      let f = file.files[0];
      const pasted = isText ? paste.value.trim() : '', name = title.value.trim();
      const isPdf = !isText, field = selectedDrive ? drive : f || isPdf ? choose : paste;
      status.textContent = '';
      status.classList.remove('msg');
      clear(title, titleError);
      clear(choose, sourceError);
      clear(drive, sourceError);
      clear(paste, sourceError);
      if (!name) return report(titleError, renzviT('courseNameRequired'), title);
      if (!f && !pasted && !selectedDrive) return report(sourceError, renzviT(isPdf ? 'pdfRequired' : 'textRequired'), field);
      if (isPdf && f && f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) return report(sourceError, renzviT('pdfRequired'), choose);
      if (!isPdf && f && !/^text\//.test(f.type) && !/\.(txt|md)$/i.test(f.name)) return report(sourceError, renzviT('textFileType'), choose);
      const max = isPdf ? CAHIER.pdfBytes : CAHIER.textBytes;
      if (f?.size > max) return report(sourceError, renzviT(isPdf ? 'pdfTooLarge' : 'textTooLarge', max / 1048576), field);

      job = new AbortController();
      const signal = job.signal;
      setBusy(true);
      let saving = false;
      let downloading = false;
      let importedPdf;
      try {
        const { data: plan } = await sb.rpc('renzvi_plan');
        const limit = CAHIER_LIMITS[plan];
        if (Number.isFinite(limit)) {
          const { count } = await sb.from('study_courses').select('id', { count: 'exact', head: true });
          signal.throwIfAborted();
          if (count >= limit) return report(status, renzviT('importQuota', limit));
        }
        signal.throwIfAborted();
        if (selectedDrive) {
          downloading = true;
          status.textContent = renzviT('driveDownloading');
          f = await selectedDrive.download(signal);
          downloading = false;
        }
        const original = f ?? new Blob([pasted], { type: 'text/plain' });
        if (original.size > max) return report(sourceError, renzviT(isPdf ? 'pdfTooLarge' : 'textTooLarge', max / 1048576), field);
        let lastProgress = -Infinity;
        const read = isPdf
          ? await cahierReadPdf(f, (n, total) => {
            const now = performance.now();
            if (n !== total && now - lastProgress < 100) return;
            lastProgress = now;
            progress.hidden = false;
            progress.max = total;
            progress.value = n;
            status.textContent = renzviT('importProgress', n, total);
          }, signal)
          : await cahierReadText(original);
        importedPdf = read.pdf;
        signal.throwIfAborted();
        const chars = read.pages.reduce((n, p) => n + p.trim().length, 0);
        // Un scan n'a presque pas de texte : au mieux des numéros de page.
        const usable = isPdf ? chars >= 20 * read.pages.length : chars > 0;
        if (!isPdf && !usable) throw cahierUserError(renzviT('emptyText'));
        const c = {
          id: crypto.randomUUID(), subject: preset.subject?.trim().slice(0, CAHIER.subject) || CAHIER_UNCLASSIFIED,
          title: name.slice(0, CAHIER.title),
          kind: isPdf ? 'pdf' : 'texte', file_name: (f?.name || 'texte-colle.txt').slice(-200), file_size: original.size,
          page_count: read.pages.length, text_chars: usable ? chars : 0,
          chapters: usable ? cahierGuess(read.pages, read.outline) : [{ id: crypto.randomUUID(), title: 'Tout le cours', page: 0, offset: 0 }],
        };
        saving = true;
        status.textContent = renzviT('importSaving');
        cancel.disabled = true; // l'envoi est court : l'interrompre laisserait des fichiers sans cours
        const files = [pathOf(c, originalName(c)), pathOf(c, 'texte.json')];
        const driveSource = selectedDrive ? { url: cahierDriveUrl(selectedDrive.url) } : undefined;
        let error = (await store.upload(files[0], original, { contentType: isPdf ? 'application/pdf' : 'text/plain', upsert: false })).error;
        if (!error) error = (await store.upload(files[1], new Blob([JSON.stringify({ v: 1, pages: read.pages, drive: driveSource })], { type: 'application/json' }), { contentType: 'application/json', upsert: false })).error;
        if (!error) error = (await sb.from('study_courses').insert(c)).error;
        if (error) {
          await store.remove(files);
          throw cahierUserError(error.code === 'P0001' && error.message === 'study_course_quota'
            ? renzviT('importQuota', Number(error.details)) : renzviT('importSaveError'));
        }
        if (gone) return;
        closeImport();
        courses.push(c);
        texts.set(c.id, Promise.resolve({ pages: read.pages, folded: null, drive: driveSource }));
        if (importedPdf) {
          pdfDuCours(c, original, importedPdf);
          importedPdf = null;
        }
        openCourse(c.id);
        expand(true);
        carnet?.showCourse?.();
        document.dispatchEvent(new CustomEvent('renzvi:cours'));
        say(usable && c.chapters.length > 1 ? renzviT('importedChapters', c.chapters.length) : '');
      } catch (err) {
        if (gone) return;
        if (err?.name === 'AbortError' || signal.aborted) status.textContent = renzviT('importCancelled');
        else {
          if (!err?.user && !downloading) console.error(err);
          const message = err?.drive ? renzviT(...err.drive) : err?.user ? err.message
            : renzviT(downloading ? 'driveUnavailable' : saving ? 'importSaveError' : isPdf ? 'pdfUnreadable' : 'textUnreadable');
          if (downloading) status.textContent = '';
          setBusy(false);
          report(saving ? status : sourceError, message, saving ? null : field);
        }
      } finally {
        importedPdf?.task.destroy().catch(() => {});
        job = null;
        if (dialog.open) setBusy(false);
      }
    };
    box.append(dialog);
    dialog.showModal();
    if (configured) void prepareDrive();
  }

  async function downloadOriginal() {
    const c = course();
    if (!c) return;
    originalBtn.disabled = true;
    const { data: blob, error } = await store.download(pathOf(c, originalName(c)));
    originalBtn.disabled = false;
    if (error || !blob) { say("L'original n'a pas pu être téléchargé. Vérifie ta connexion.", true); return; }
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: c.file_name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // Deux appuis pour supprimer : le premier demande confirmation pendant quelques secondes.
  async function removeCourse() {
    const c = course();
    if (!c) return;
    if (armed !== c.id) {
      armed = c.id;
      removeBtn.textContent = `Supprimer « ${c.title.slice(0, 40)} » ? Appuie encore`;
      setTimeout(() => { if (armed === c.id) { armed = null; removeBtn.textContent = 'Supprimer ce cours'; } }, 4000);
      return;
    }
    armed = null;
    removeBtn.textContent = 'Supprimer ce cours';
    removeBtn.disabled = true;
    const { error } = await sb.from('study_courses').delete().eq('id', c.id);
    removeBtn.disabled = false;
    if (gone) return;
    if (error) { say("La suppression n'a pas abouti. Vérifie ta connexion et réessaie.", true); return; }
    // shortcut: si cet appel échoue, les fichiers restent dans le stockage sans cours ; ajouter un nettoyage serveur si ça arrive.
    store.remove([pathOf(c, originalName(c)), pathOf(c, 'texte.json')]);
    courses = courses.filter(x => x !== c);
    texts.delete(c.id);
    delete at[c.id];
    say(`« ${c.title} » est supprimé.`);
    openCourse(courses.at(-1)?.id ?? null);
  }

  // « Revoir dans le cours » depuis une carte : ouvre le cours au chapitre du passage et le surligne.
  const onRevoir = e => {
    const d = e.detail;
    if ((d.reader && d.reader !== box) || (!d.reader && box.closest('[inert]'))) return;
    if (state !== 'ready' || importDialog?.open) return;
    const c = courses.find(x => x.id === d.course);
    if (!c) { d.found ||= 'absent'; return; }
    d.found = true;
    if (job) return;
    mode = 'read';
    cardDraft = null;
    current = c.id;
    query = search.value = '';
    say('');
    const place = () => {
      chapterIndex = cahierChapterAt(c.chapters, d.page, d.offset);
      at[c.id] = { chapter: c.chapters[chapterIndex].id, y: 0 };
    };
    place();
    draw();
    // Les chapitres sont remis en ordre au chargement du texte : on replace le chapitre, puis on surligne.
    const live = () => !gone && course() === c && !query && mode === 'read';
    loadText(c).then(() => {
      if (!live()) return null;
      place();
      persist();
      draw();
      return loadText(c);
    }).then(t => {
      if (!t || !live()) return;
      // Le widget fermé montre un livre : le passage se lit dans le carnet, ouvert avant d'y placer le passage.
      if (box.classList.contains('cahier-livre-on')) expand(true);
      drawReader(c, t, d);
    }, () => {});
    if (!box.classList.contains('cahier-open')) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  document.addEventListener('renzvi:revoir', onRevoir);

  const onZvi = ({ detail }) => {
    if (apercu || box.dataset.widget !== 'cahier' || state !== 'ready') return;
    if (job || importDialog?.open) { detail.message = 'Termine l’import en cours avant d’ouvrir un autre cours.'; return; }
    const replier = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
    const chercher = (liste, nom) => {
      const texte = replier(nom);
      if (!texte) return [];
      const exacts = liste.filter(x => x.id === nom || replier(x.title) === texte);
      return exacts.length ? exacts : liste.filter(x => replier(x.title).includes(texte));
    };
    let trouves = detail.titre ? chercher(courses, detail.titre) : courses;
    if (detail.titre && trouves.length !== 1) {
      detail.message = trouves.length ? 'Plusieurs cours correspondent. Précise le titre.' : 'Je ne trouve pas ce cours dans ton Cahier.';
      return;
    }
    let chapitre;
    if (detail.chapitre) {
      const candidats = trouves.flatMap(c => c.chapters.map(ch => ({ ...ch, cours: c })));
      const chapitres = chercher(candidats, detail.chapitre);
      if (chapitres.length !== 1) {
        detail.message = chapitres.length ? 'Plusieurs chapitres correspondent. Précise le cours et le chapitre.' : 'Je ne trouve pas ce chapitre dans ton Cahier.';
        return;
      }
      chapitre = chapitres[0];
      trouves = [chapitre.cours];
    }
    if (trouves.length !== 1) { detail.message = 'Précise le cours à ouvrir.'; return; }
    const c = trouves[0];
    detail.cible = c.id;
    if (chapitre) detail.chapitre = chapitre.id;
    if (detail.resoudre) { detail.ok = true; return; }
    if (box.closest('[inert]')) { detail.message = 'Ferme la vue agrandie avant d’ouvrir le cours.'; return; }
    openCourse(c.id, !chapitre);
    if (chapitre) openChapter(c.chapters.findIndex(ch => ch.id === chapitre.id));
    expand(true);
    grow.focus({ preventScroll: true });
    detail.ok = true;
    detail.message = chapitre ? `Chapitre « ${chapitre.title} » ouvert dans « ${c.title} ».` : `Cours « ${c.title} » ouvert.`;
  };
  if (!apercu) document.addEventListener('renzvi:zvi-cours', onZvi);
  const selectionZvi = ({ detail }) => {
    const c = course();
    if (!c || !box.classList.contains('cahier-open') || mode !== 'read' || query || view.hidden || !lastSel || passageZvi !== lastSel ||
        lastSel.cours !== c.id || lastSel.chapitre !== c.chapters[chapterIndex]?.id) return;
    const { page, offset, length, text } = lastSel;
    if (length > 2000) { detail.message = 'Sélectionne un passage de 2 000 caractères maximum.'; return; }
    detail.selection = { course_id: c.id, page, pos: offset, length, quote: text };
  };
  const rafraichirNotesZvi = () => {
    livreData.clear();
    const c = course();
    if (!c) return;
    if (carnet?.isOpen()) carnet.rechargerNotes();
    else if (box.classList.contains('cahier-livre-on')) loadText(c).then(t => {
      if (!gone && course() === c && !carnet?.isOpen()) drawLivre(c, t);
    }, () => {});
  };
  if (!apercu) {
    document.addEventListener('renzvi:zvi-selection', selectionZvi);
    document.addEventListener('renzvi:zvi-contexte', contexteZvi);
    document.addEventListener('renzvi:zvi-notes-cahier', rafraichirNotesZvi);
  }

  function contexteZvi({ detail }) {
    const c = course(), chapitre = c?.chapters[chapterIndex];
    if (!c || !chapitre || !box.classList.contains('cahier-open') || box.closest('[hidden],[inert]') || detail.cours) return;
    Object.assign(detail, { cours: c.id, chapitre: chapitre.id });
    if (passageZvi?.cours === c.id && passageZvi.chapitre === chapitre.id) {
      const { page, offset: pos, length } = passageZvi;
      detail.selection = { page, pos, length };
    }
  }

  const onSaved = e => {
    if (e.detail.widget !== 'cahier' || e.detail.from !== 'etude') return;
    const saved = peer('cahier');
    if (!saved) return;
    at = positions(saved);
    current = saved.course;
    livreData.clear();
    if (state !== 'ready') return;
    if (current && !course()) loadCourses();
    else openCourse(current, false);
  };
  if (!apercu && box.dataset.widget === 'cahier') document.addEventListener('renzvi:donnees', onSaved);

  pick.onchange = () => { say(''); openCourse(pick.value); };
  chapterPick.onchange = () => openChapter(Number(chapterPick.value));
  search.oninput = () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      query = search.value.trim().length >= 2 ? search.value : '';
      if (window.CSS?.highlights) CSS.highlights.delete('cahier');
      const c = course();
      if (c) loadText(c).then(t => { if (course() === c) query ? drawResults(c, t) : drawReader(c, t); }, () => {});
    }, 200);
  };

  loadCourses();
  return () => {
    gone = true;
    box.removeEventListener('pointerdown', signalerInteraction);
    watchFigures?.disconnect();
    box.querySelector('.cahier-visionneuse[open]')?.close();
    fermerPdf();
    job?.abort();
    closeImport();
    clearTimeout(searchTimer);
    expand(false);
    clearTimeout(saveTimer);
    carnet?.destroy();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('selectionchange', onSelect);
    document.removeEventListener('renzvi:revoir', onRevoir);
    document.removeEventListener('renzvi:zvi-cours', onZvi);
    document.removeEventListener('renzvi:zvi-selection', selectionZvi);
    document.removeEventListener('renzvi:zvi-contexte', contexteZvi);
    document.removeEventListener('renzvi:zvi-notes-cahier', rafraichirNotesZvi);
    document.removeEventListener('renzvi:donnees', onSaved);
    document.removeEventListener('renzvi:importer', onPrefill);
    document.removeEventListener('renzvi:cours', onClassified);
  };
}
