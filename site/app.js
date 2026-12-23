import { cropTo, fitInside, fitToLimit, parseLimit, parseMinimum, photoPresets, presetPixels } from './fit.js';

const $ = (id) => document.getElementById(id);
let files = [];
let run = 0;
let urls = [];

const kb = (n) => (n < 1e6 ? `${(n / 1000).toFixed(n < 1e4 ? 1 : 0)} KB` : `${(n / 1e6).toFixed(2)} MB`);

function clearResults() {
  urls.forEach(URL.revokeObjectURL);
  urls = [];
  $('list').replaceChildren();
  $('status').textContent = '';
}

function encoder(bitmap, crop, type) {
  return (w, h, q) =>
    new Promise((resolve, reject) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; // transparent PNGs would turn black in JPEG
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, crop.x, crop.y, crop.width, crop.height, 0, 0, w, h);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('Your browser could not save this picture'))), type, q);
    });
}

async function convert(file, limit, minBytes, w, h, type) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('Your browser cannot open this file as a picture');
  }
  const exact = w && h;
  const size = exact ? { width: w, height: h } : fitInside(bitmap.width, bitmap.height, w, h);
  const crop = exact ? cropTo(bitmap.width, bitmap.height, w, h) : { x: 0, y: 0, width: bitmap.width, height: bitmap.height };
  try {
    return await fitToLimit(encoder(bitmap, crop, type), { ...size, limit, minBytes, fixedSize: Boolean(exact) });
  } finally {
    bitmap.close();
  }
}

async function update() {
  const me = ++run;
  $('error').textContent = '';
  if (!files.length) return;
  let limit;
  let minBytes;
  try {
    limit = parseLimit($('limit').value);
    minBytes = parseMinimum($('minimum').value);
    if (minBytes > limit) throw new Error('The minimum size cannot exceed the maximum size');
  } catch (e) {
    clearResults();
    $('error').textContent = e.message;
    return;
  }
  const type = $('type').value;
  const rows = [];
  $('status').textContent = 'Working…';
  const fresh = [];
  for (const file of files) {
    const li = document.createElement('li');
    const text = document.createElement('div');
    const name = Object.assign(document.createElement('strong'), { textContent: file.name });
    const info = document.createElement('span');
    text.append(name, info);
    try {
      const r = await convert(file, limit, minBytes, Number($('w').value), Number($('h').value), type);
      if (me !== run) return fresh.forEach(URL.revokeObjectURL);
      const url = URL.createObjectURL(r.blob);
      fresh.push(url);
      info.textContent = `${kb(file.size)} → ${kb(r.blob.size)} · ${r.width}×${r.height} px`;
      const img = Object.assign(new Image(), { src: url, alt: '' });
      const a = Object.assign(document.createElement('a'), { href: url, textContent: 'Download' });
      a.download = `${file.name.replace(/\.[^.]+$/, '')}-fit.${type === 'image/webp' ? 'webp' : 'jpg'}`;
      li.append(img, text, a);
    } catch (e) {
      if (me !== run) return fresh.forEach(URL.revokeObjectURL);
      info.textContent = e.message;
      li.className = 'bad';
      li.append(text);
    }
    rows.push(li);
  }
  urls.forEach(URL.revokeObjectURL);
  urls = fresh;
  $('list').replaceChildren(...rows);
  const sizeRange = minBytes ? `from ${kb(minBytes)} to ${kb(limit)}` : `up to ${kb(limit)}`;
  $('status').textContent = `${fresh.length} of ${files.length} ready, each ${sizeRange}`;
}

const add = (list) => {
  files = [...list];
  update();
};
$('file').onchange = (e) => add(e.target.files);
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault();
  if (e.dataTransfer.files.length) add(e.dataTransfer.files);
});
addEventListener('paste', (e) => e.clipboardData.files.length && add(e.clipboardData.files));
const photoPreset = $('photo-preset');
const photoSource = $('photo-source');
for (const preset of photoPresets) {
  const label = `${preset.label} (${preset.widthMm} × ${preset.heightMm} mm)`;
  photoPreset.append(new Option(label, preset.id));
}

let timer;
$('opts').addEventListener('input', (e) => {
  if (e.target === photoPreset) {
    const preset = photoPresets.find(({ id }) => id === photoPreset.value);
    photoSource.hidden = !preset;
    if (preset) {
      const { width, height } = presetPixels(preset);
      $('w').value = width;
      $('h').value = height;
      photoSource.href = preset.source;
    }
  } else if (e.target === $('w') || e.target === $('h')) {
    photoPreset.value = '';
    photoSource.hidden = true;
  }
  ++run;
  clearResults();
  clearTimeout(timer);
  timer = setTimeout(update, 250);
});
$('opts').addEventListener('submit', (e) => e.preventDefault());
document.querySelector('.presets').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  $('limit').value = b.textContent;
  clearTimeout(timer);
  clearResults();
  update();
});
