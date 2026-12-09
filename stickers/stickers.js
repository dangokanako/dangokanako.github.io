const grid = document.querySelector('#grid');
const status = document.querySelector('#status');
const columns = document.querySelector('#columns');
const columnControl = columns.closest('label');
const packs = [...document.querySelectorAll('[data-pack]')];
const categoryControl = document.querySelector('.categories');
const categories = [...document.querySelectorAll('[data-category]')];
const credits = document.querySelector('footer');
const columnsKey = 'blog-sticker-columns';
const loadPack = {
  musume: () => import('./catalog.js').then(module => module.stickers.musume),
  blake: () => import('./catalog.js').then(module => module.stickers.blake),
  'lucky-star': () => import('./lucky-star.js').then(module => module.luckyStar),
  exusiai: () => import('./exusiai.js').then(module => module.exusiai),
};
const imageTypes = { gif: 'image/gif', jpg: 'image/jpeg', png: 'image/png' };

let currentPack;
let stickers = [];
let category = '';
let statusTimer;

function render() {
  const cards = document.createDocumentFragment();

  for (const [index, sticker] of stickers.entries()) {
    if (!categoryControl.hidden && category && sticker.category !== category) continue;

    const name = sticker.name ?? `${currentPack.textContent} ${index + 1}`;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'sticker';
    card.setAttribute('aria-label', `复制 ${name}`);

    const image = document.createElement('img');
    image.alt = name;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.src = new URL(`./images/${sticker.file}`, import.meta.url).href;

    card.append(image);
    if (sticker.name) {
      const label = document.createElement('span');
      label.textContent = sticker.name;
      card.append(label);
    }
    cards.append(card);
  }

  grid.replaceChildren(cards);
}

async function openPack() {
  const hash = location.hash || '#musume';
  const selected = packs.find(link => link.hash === hash);
  if (selected === currentPack) return;
  currentPack = selected;
  stickers = [];
  grid.replaceChildren();
  for (const link of packs) {
    if (link === selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  categoryControl.hidden = true;
  credits.hidden = true;
  columnControl.hidden = !selected;
  if (!selected) return;

  try {
    const pack = selected.dataset.pack;
    const entries = await loadPack[pack]();
    if (currentPack !== selected) return;
    stickers = entries;
    categoryControl.hidden = !entries.some(entry => entry.category);
    for (const credit of credits.children) credit.hidden = credit.dataset.credit !== selected.dataset.credit;
    credits.hidden = !selected.dataset.credit;
    render();
  } catch {
    if (currentPack === selected) grid.textContent = '表情加载失败，请刷新重试。';
  }
}

for (const button of categories) {
  button.addEventListener('click', () => {
    if (category === button.dataset.category) return;
    category = button.dataset.category;
    for (const option of categories) option.setAttribute('aria-pressed', String(option === button));
    render();
  });
}

function applyColumns() {
  if (columns.value === 'auto') {
    grid.style.removeProperty('--columns');
  } else {
    grid.style.setProperty('--columns', columns.value);
  }
}

try {
  const saved = localStorage.getItem(columnsKey);
  if ([...columns.options].some(option => option.value === saved)) columns.value = saved;
} catch {
  // The layout still works when the browser blocks storage.
}
applyColumns();
columns.addEventListener('change', () => {
  applyColumns();
  try {
    localStorage.setItem(columnsKey, columns.value);
  } catch {
    // Keep the current selection for this visit.
  }
});

function imageAsHtml(blob, alt) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = document.createElement('img');
      image.src = reader.result;
      image.alt = alt;
      resolve(new Blob([image.outerHTML], { type: 'text/html' }));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function stillImageAsPng(blob) {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(png => {
      if (png) resolve(png);
      else reject(new Error('Unable to encode PNG'));
    }, 'image/png');
  });
}

grid.addEventListener('click', async event => {
  const card = event.target.closest('.sticker');
  if (!card || grid.hasAttribute('aria-busy')) return;

  clearTimeout(statusTimer);
  status.textContent = '';
  if (!navigator.clipboard?.write || !window.ClipboardItem) return;

  const image = card.querySelector('img');
  grid.setAttribute('aria-busy', 'true');

  try {
    const type = imageTypes[image.src.split('.').pop()];
    const original = fetch(image.src).then(response => {
      if (!response.ok) throw new Error('Sticker unavailable');
      return response.arrayBuffer();
    }).then(bytes => {
      return new Blob([bytes], { type });
    });
    // Keep the original animation in the HTML representation.
    const html = original.then(blob => imageAsHtml(blob, image.alt));
    const formats = { 'text/html': html };
    if (type === 'image/jpeg') formats['image/png'] = original.then(stillImageAsPng);
    if (type === 'image/png' || ClipboardItem.supports?.(type)) {
      formats[type] = original;
    } else if (ClipboardItem.supports?.(`web ${type}`)) {
      formats[`web ${type}`] = original;
    }

    const write = navigator.clipboard.write([new ClipboardItem(formats)]);
    await Promise.all([write, ...Object.values(formats)]);
    status.textContent = '已复制';
    statusTimer = setTimeout(() => { status.textContent = ''; }, 3500);
  } catch {
    // Leave the status blank unless the clipboard write succeeds.
  } finally {
    grid.removeAttribute('aria-busy');
  }
});

window.addEventListener('hashchange', openPack);
openPack();
