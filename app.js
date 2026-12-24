import { EL } from './i18n.js';

const KEY = 'two-pillars';
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const state = {
  program: [
    ['chest', 'upper chest', 'abs', 'lower back'],
    ['lats vertical', 'lats horizontal', 'traps', 'front neck', 'back neck'],
    ['biceps', 'triceps', 'rear delts', 'side delts', 'forearms', 'reverse forearms'],
  ].map(day => day.map(name => ({ name: `${name} 3x12`, done: false }))),
  workouts: {}, // { 'YYYY-MM-DD': [{ name, sets: [{ weight, reps }] }] }
  unit: 'kg',
  weights: {},  // { 'YYYY-MM-DD': number }
  food: {},     // { 'YYYY-MM-DD': [{ meal, name, grams, per100, kcal, protein, carbs, fat }] }
  goals: { kcal: 2200, protein: 150, carbs: 230, fat: 70 },
  tab: 'train',
  lang: navigator.language.startsWith('el') ? 'el' : 'en',
  ...JSON.parse(localStorage.getItem(KEY) || '{}'),
};
let day = new Date();

// Translate; {} is replaced by the value.
const t = (text, value) => ((state.lang === 'el' && EL[text]) || text).replace('{}', () => value);

const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const dateKey = (d = day) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const num = v => Math.max(0, parseFloat(String(v).replace(',', '.')) || 0);
const round = n => Math.round(n);
const shortDate = key => new Date(`${key}T12:00`).toLocaleDateString(state.lang === 'el' ? 'el-GR' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

// Tiny DOM builder; text is always inserted as text, never HTML.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on') || k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat().filter(c => c !== undefined && c !== null && c !== false));
  return el;
}

const view = document.getElementById('view');
const sheet = document.getElementById('sheet');

function render() {
  const today = dateKey(new Date());
  document.getElementById('today').textContent = dateKey() === today ? t('Today') : shortDate(dateKey());
  for (const b of document.querySelectorAll('.tabs button')) {
    b.setAttribute('aria-current', b.dataset.tab === state.tab ? 'page' : 'false');
  }
  document.documentElement.lang = state.lang;
  for (const [selector, text] of [['[data-tab=train]', 'Training'], ['[data-tab=eat]', 'Nutrition'], ['#help', 'How to use'], ['#install', 'Install app']]) {
    document.querySelector(selector).textContent = t(text);
  }
  document.getElementById('prev').ariaLabel = t('Previous day');
  document.getElementById('next').ariaLabel = t('Next day');
  document.getElementById('lang').textContent = state.lang === 'el' ? 'English' : 'Ελληνικά';
  document.querySelector('.date').hidden = state.tab === 'train';
  view.replaceChildren(...(state.tab === 'train' ? trainView() : eatView()));
}

function commit() { save(); render(); }

function openSheet(title, ...body) {
  sheet.replaceChildren(
    h('div', { className: 'head' },
      h('strong', {}, title),
      h('button', { className: 'icon', ariaLabel: t('Close'), onclick: () => sheet.close() }, '✕')),
    ...body.flat(Infinity).filter(Boolean));
  if (!sheet.open) sheet.showModal();
}

/* ---------- Training ---------- */

// The program is written like a note: one exercise per line, a blank line between days.
function parseProgram(text, old) {
  return text.split(/\n\s*\n/).map((block, i) => block.split('\n').map(line => line.trim()).filter(Boolean)
    .map(name => ({ name, done: !!old[i]?.some(x => x.done && x.name === name) })))
    .filter(day => day.length);
}

function editProgram() {
  const box = h('textarea', { name: 'program', rows: 16, ariaLabel: t('Program'), spellcheck: false });
  box.value = state.program.map(day => day.map(x => x.name).join('\n')).join('\n\n');
  openSheet(t('Edit program'),
    h('p', { className: 'muted' }, t('One exercise per line. Leave an empty line between days.')),
    form(t('Save'), () => {
      state.program = parseProgram(box.value, state.program);
      sheet.close();
      commit();
    }, box));
}

// "chest 3x12" and "chest 3x10" share one history.
const liftName = text => text.replace(/\s*\d+\s*[x×χ]\s*\d+\s*$/i, '').trim() || text;

// Logged sessions of an exercise, newest first.
function history(name) {
  return Object.keys(state.workouts).sort().reverse().flatMap(date => {
    const sets = state.workouts[date]
      .filter(e => e.name.toLowerCase() === name.toLowerCase())
      .flatMap(e => e.sets)
      .filter(s => s.reps);
    return sets.length ? [{ date, sets }] : [];
  });
}

// Today's sets for one exercise, with every earlier session underneath.
function logSheet(name) {
  const today = dateKey(new Date());
  const past = history(name).filter(s => s.date !== today);
  const stored = state.workouts[today]?.find(e => e.name.toLowerCase() === name.toLowerCase());
  const entry = stored || { name, sets: [{ weight: past[0]?.sets[0].weight ?? '', reps: '' }] };

  const keep = () => {
    if (!(state.workouts[today] ||= []).includes(entry)) state.workouts[today].push(entry);
    save();
  };
  const field = (set, key, i) => h('input', {
    value: set[key], inputMode: key === 'reps' ? 'numeric' : 'decimal',
    ariaLabel: t(`Set {} ${key}`, i + 1),
    oninput: e => { set[key] = e.target.value === '' ? '' : num(e.target.value); keep(); },
    onfocus: e => e.target.select(),
  });
  const rows = h('div');
  const draw = () => rows.replaceChildren(...entry.sets.map((set, i) => h('div', { className: 'set' },
    h('span', { className: 'muted' }, String(i + 1)),
    field(set, 'weight', i),
    field(set, 'reps', i),
    h('button', { className: 'icon', ariaLabel: t('Remove set {}', i + 1), onclick: () => { entry.sets.splice(i, 1); keep(); draw(); } }, '−'))));
  draw();

  openSheet(name,
    h('div', { className: 'set cols' }, h('span'),
      h('button', {
        className: 'muted', ariaLabel: t('Switch between kg and lb'),
        onclick: () => { state.unit = state.unit === 'kg' ? 'lb' : 'kg'; save(); logSheet(name); },
      }, `${state.unit} ⇄`),
      h('span', {}, t('reps')), h('span')),
    rows,
    h('button', {
      className: 'add',
      onclick: () => { entry.sets.push({ ...(entry.sets.at(-1) || { weight: '', reps: '' }) }); keep(); draw(); },
    }, t('+ Set')),
    past.map(p => h('section', {},
      h('div', { className: 'muted' }, shortDate(p.date)),
      h('div', {}, p.sets.map(x => `${x.weight || 0} ${state.unit} × ${x.reps}`).join(', ')))));
}

function trainView() {
  return [
    ...state.program.map(day => h('section', {},
      day.map(item => h('div', { className: 'check' },
        h('input', { type: 'checkbox', ariaLabel: t('Done: {}', item.name), checked: item.done, onchange: e => { item.done = e.target.checked; commit(); } }),
        h('button', { className: item.done ? 'muted' : '', onclick: () => logSheet(liftName(item.name)) }, item.name))),
      day.some(x => x.done) && h('button', {
        className: 'add',
        onclick: () => { day.forEach(x => { x.done = false; }); commit(); },
      }, t('Untick all')))),
    ...(state.program.length ? [] : [h('p', { className: 'empty' }, t('No program yet.'))]),
    h('div', { className: 'foot' }, h('button', { className: 'muted', onclick: editProgram }, t('Edit program'))),
  ];
}

/* ---------- Nutrition ---------- */

const macroLine = f => { const [p, c, l] = state.lang === 'el' ? ['Π', 'Υ', 'Λ'] : ['P', 'C', 'F']; return `${p} ${round(f.protein)} · ${c} ${round(f.carbs)} · ${l} ${round(f.fat)}`; };
const scale = (per100, grams) => Object.fromEntries(Object.entries(per100).map(([k, v]) => [k, v * grams / 100]));
const bar = (value, goal) => h('div', { className: 'bar' }, h('i', { style: `width:${goal ? Math.min(100, value / goal * 100) : 0}%` }));

function eatView() {
  const entries = state.food[dateKey()] || [];
  const total = k => entries.reduce((sum, e) => sum + e[k], 0);
  const { goals } = state;
  const left = round(goals.kcal - total('kcal'));

  return [
    h('button', { className: 'summary', ariaLabel: t('Edit daily goals'), onclick: editGoals },
      h('div', {}, h('span', { className: 'big' }, String(round(total('kcal')))), h('span', { className: 'muted' }, ` / ${goals.kcal} kcal`)),
      h('div', { className: 'muted' }, left >= 0 ? t('{} left', left) : t('{} over', -left)),
      bar(total('kcal'), goals.kcal),
      h('div', { className: 'macros' }, ['protein', 'carbs', 'fat'].map(k => h('div', {},
        h('div', { className: 'muted' }, t(k[0].toUpperCase() + k.slice(1))),
        bar(total(k), goals[k]),
        h('div', {}, `${round(total(k))} / ${goals[k]} g`))))),
    weightRow(),
    ...MEALS.map(meal => {
      const items = entries.filter(e => e.meal === meal);
      return h('section', {},
        h('div', { className: 'head' },
          h('span', { className: 'title' }, t(meal)),
          h('span', { className: 'head' },
            items.length ? h('span', { className: 'muted' }, `${round(items.reduce((s, e) => s + e.kcal, 0))} kcal`) : null,
            h('button', { className: 'icon', ariaLabel: t('Add to {}', t(meal)), onclick: () => addFood(meal) }, '+'))),
        items.map(entry => h('div', { className: 'item' },
          h('button', { onclick: () => editEntry(entry) },
            h('span', {}, entry.name, h('div', { className: 'muted' }, `${entry.grams ? `${entry.grams} g · ` : ''}${macroLine(entry)}`)),
            h('span', {}, String(round(entry.kcal)))),
          h('button', {
            className: 'icon', ariaLabel: t('Remove {}', entry.name),
            onclick: () => { state.food[dateKey()].splice(state.food[dateKey()].indexOf(entry), 1); commit(); },
          }, '✕'))));
    }),
  ];
}

/* ---------- Body weight ---------- */

function weightRow() {
  const value = state.weights[dateKey()];
  return h('section', {},
    h('button', { className: 'weight', onclick: weightSheet },
      h('span', { className: 'title' }, t('Weight')),
      h('span', { className: 'muted' }, value ? `${value} ${state.unit}` : '+')));
}

// A line through every weigh-in, spaced by date.
function weightChart(dates) {
  const time = d => Date.parse(d);
  const values = dates.map(d => state.weights[d]);
  const low = Math.min(...values), range = Math.max(...values) - low || 1;
  const points = dates.map(d => [
    300 * (time(d) - time(dates[0])) / (time(dates.at(-1)) - time(dates[0])),
    76 - 72 * (state.weights[d] - low) / range,
  ].join(',')).join(' ');
  const box = document.createElement('div');
  box.innerHTML = `<svg class="chart" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}"/></svg>`; // numbers only
  return box;
}

function weightSheet() {
  const date = dateKey();
  const dates = Object.keys(state.weights).sort();
  const field = numberField(t(`Weight (${state.unit})`), 'weight', state.weights[date]);
  openSheet(t('Weight'),
    form(t('Save'), ({ weight }) => {
      // Saving an empty box removes that day's weigh-in.
      if (num(weight)) state.weights[date] = num(weight);
      else delete state.weights[date];
      sheet.close();
      commit();
    }, h('div', { className: 'muted' }, shortDate(date)), field),
    dates.length > 1 ? weightChart(dates) : null,
    [...dates].reverse().map(d => h('div', { className: 'entry' },
      h('span', { className: 'muted' }, shortDate(d)),
      h('span', {}, `${state.weights[d]} ${state.unit}`))));
  field.querySelector('input').focus();
}

const numberField = (label, name, value, required = false) =>
  h('label', {}, label, h('input', { name, value: value ?? '', inputMode: 'decimal', required }));

function form(submitLabel, onSubmit, ...children) {
  return h('form', {
    onsubmit: e => { e.preventDefault(); onSubmit(Object.fromEntries(new FormData(e.target))); },
  }, ...children, h('button', { className: 'primary' }, submitLabel));
}

function editGoals() {
  openSheet(t('Daily goals'), form(t('Save'), data => {
    for (const k in state.goals) state.goals[k] = round(num(data[k]));
    sheet.close();
    commit();
  },
  numberField(t('Calories (kcal)'), 'kcal', state.goals.kcal, true),
  numberField(t('Protein (g)'), 'protein', state.goals.protein, true),
  numberField(t('Carbs (g)'), 'carbs', state.goals.carbs, true),
  numberField(t('Fat (g)'), 'fat', state.goals.fat, true)));
}

function addEntry(entry) {
  (state.food[dateKey()] ||= []).push(entry);
  sheet.close();
  commit();
}

// Food with known per-100 g values: ask for the amount only.
function amountSheet(food, submitLabel, onSave) {
  const preview = h('p', { className: 'muted' });
  const update = grams => {
    const n = scale(food.per100, num(grams));
    preview.textContent = `${round(n.kcal)} kcal · ${macroLine(n)}`;
  };
  const start = food.grams || 100;
  const field = numberField(t('Amount (g)'), 'grams', start, true);
  field.querySelector('input').oninput = e => update(e.target.value);
  update(start);
  openSheet(food.name, form(submitLabel, ({ grams }) => {
    const g = num(grams);
    if (g) onSave({ name: food.name, per100: food.per100, grams: g, ...scale(food.per100, g) });
  }, field, preview));
  field.querySelector('input').select();
}

// Food typed by hand: totals for what was eaten.
function manualSheet(title, food, submitLabel, onSave) {
  const v = k => food[k] === undefined ? '' : round(food[k] * 10) / 10;
  openSheet(title, form(submitLabel, data => onSave({
    name: data.name.trim() || t('Quick add'), grams: null, per100: null,
    kcal: num(data.kcal), protein: num(data.protein), carbs: num(data.carbs), fat: num(data.fat),
  }),
  h('label', {}, t('Name'), h('input', { name: 'name', value: food.name || '' })),
  h('div', { className: 'grid' },
    numberField(t('Calories'), 'kcal', v('kcal'), true),
    numberField(t('Protein (g)'), 'protein', v('protein')),
    numberField(t('Carbs (g)'), 'carbs', v('carbs')),
    numberField(t('Fat (g)'), 'fat', v('fat')))));
}

function editEntry(entry) {
  const onSave = changes => { Object.assign(entry, changes); sheet.close(); commit(); };
  if (entry.per100) amountSheet(entry, t('Save'), onSave);
  else manualSheet(t('Edit food'), entry, t('Save'), onSave);
}

function recentFoods() {
  const seen = new Map();
  for (const date of Object.keys(state.food).sort().reverse()) {
    for (const e of [...state.food[date]].reverse()) {
      if (!seen.has(e.name.toLowerCase())) seen.set(e.name.toLowerCase(), e);
    }
  }
  return [...seen.values()];
}

// Open Food Facts: free database, no API key.
async function searchFoods(query, signal) {
  const url = new URL('https://search.openfoodfacts.org/search');
  url.search = new URLSearchParams({ q: query, page_size: 20, fields: 'product_name,brands,nutriments,serving_quantity' });
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(res.status);
  return (await res.json()).hits.flatMap(p => toFood(p) || []);
}

// An Open Food Facts product as a food, or null if it has no macros.
function toFood(p) {
  const n = p?.nutriments || {};
  const kcal = n['energy-kcal_100g'];
  if (!p?.product_name || kcal === undefined) return null;
  const brand = [p.brands].flat()[0]?.replace(/^\w\w:/, '');
  return {
    name: brand ? `${p.product_name} (${brand})` : p.product_name,
    grams: Number(p.serving_quantity) || 100,
    per100: { kcal, protein: n.proteins_100g || 0, carbs: n.carbohydrates_100g || 0, fat: n.fat_100g || 0 },
  };
}

// iPhones have no built-in barcode reader, so one is downloaded when needed.
async function barcodeReader() {
  const formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13')) {
    return new BarcodeDetector({ formats });
  }
  const { BarcodeDetector: Ponyfill } = await import('https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/es/ponyfill.js');
  return new Ponyfill({ formats });
}

async function scanSheet(meal, add) {
  const video = h('video', { muted: true, playsInline: true, ariaLabel: t('Camera') });
  const status = h('p', { className: 'muted', role: 'status' }, t('Point the camera at the barcode.'));
  const manual = h('button', { className: 'primary', type: 'button', onclick: () => manualSheet(t(meal), {}, t('Add to {}', t(meal)), add) }, t('Type it in instead'));
  openSheet(t('Scan barcode'), video, status, manual);
  const open = () => sheet.open && video.isConnected;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = stream;
    await video.play();
    const reader = await barcodeReader();
    let code;
    while (open() && !code) {
      code = (await reader.detect(video))[0]?.rawValue;
      if (!code) await new Promise(r => setTimeout(r, 200));
    }
    if (!open()) return;
    status.textContent = t('Looking it up…');
    stream.getTracks().forEach(t => t.stop());
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,nutriments,serving_quantity`);
    if (!res.ok && res.status !== 404) throw new Error(res.status);
    const food = toFood((await res.json()).product);
    if (!open()) return;
    if (food) amountSheet(food, t('Add to {}', t(meal)), add);
    else status.textContent = t('This product isn’t in the database yet.');
  } catch {
    status.textContent = stream
      ? t('Couldn’t scan right now. Check your connection and try again.')
      : t('Couldn’t open the camera. Allow camera access and try again.');
  } finally {
    stream?.getTracks().forEach(t => t.stop());
  }
}

function addFood(meal) {
  const add = food => addEntry({ ...food, meal });
  const results = h('div');
  const status = h('p', { className: 'muted', role: 'status' });
  let timer, controller;

  const row = food => {
    const n = food.per100 ? scale(food.per100, food.grams) : food;
    return h('button', {
      className: 'result', type: 'button',
      onclick: () => food.per100
        ? amountSheet(food, t('Add to {}', t(meal)), add)
        : manualSheet(t(meal), food, t('Add to {}', t(meal)), add),
    },
    h('span', {}, food.name, h('div', { className: 'muted' }, `${food.grams ? `${food.grams} g · ` : ''}${macroLine(n)}`)),
    h('span', {}, String(round(n.kcal))));
  };

  const search = query => {
    clearTimeout(timer);
    controller?.abort();
    const q = query.trim();
    const mine = recentFoods().filter(f => f.name.toLowerCase().includes(q.toLowerCase())).slice(0, q ? 5 : 8);
    results.replaceChildren(...mine.map(row));
    status.textContent = q.length < 2 ? '' : t('Searching…');
    if (q.length < 2) return;
    timer = setTimeout(async () => {
      controller = new AbortController();
      const { signal } = controller;
      try {
        const found = await searchFoods(q, signal);
        if (signal.aborted) return;
        const names = new Set(mine.map(f => f.name.toLowerCase()));
        results.append(...found.filter(f => !names.has(f.name.toLowerCase())).map(row));
        status.textContent = results.children.length ? '' : t('Nothing found. Enter it manually.');
      } catch {
        if (!signal.aborted) status.textContent = t('Search is unavailable. Enter it manually.');
      }
    }, 400);
  };

  const input = h('input', { type: 'search', placeholder: t('Search food'), ariaLabel: t('Search food'), oninput: e => search(e.target.value) });
  openSheet(t(meal),
    h('button', { className: 'primary', type: 'button', onclick: () => scanSheet(meal, add) }, t('Scan barcode')),
    h('div', { className: 'row' }, input,
      h('button', { type: 'button', onclick: () => manualSheet(t(meal), { name: input.value }, t('Add to {}', t(meal)), add) }, t('Manual'))),
    status, results);
  search('');
}

/* ---------- Help and install ---------- */

function showHelp() {
  const part = (title, ...lines) => [h('h3', {}, t(title)), h('ul', {}, lines.map(l => h('li', {}, t(l))))];
  openSheet(t('How to use'),
    part('Training',
      'Tick each exercise as you finish it.',
      'Tap its name to log weight and reps and see past sessions.',
      'When you start that day again, tap Untick all.',
      'Tap Edit program to change it.'),
    part('Nutrition',
      'Tap the calorie number to set your daily goals.',
      'Tap + next to a meal, then scan the barcode or search.',
      'Can’t find it? Tap Manual and type it in.',
      'Tap Weight to type in what your scale shows.'),
    part('Good to know',
      'In Nutrition, use the arrows at the top to see other days.',
      'Training works without internet. Food search and barcode scanning need it.',
      'Your entries stay on this device only. If you delete the app or clear your browser, they’re gone.'));
}

const installButton = document.getElementById('install');
let installPrompt; // Android and desktop Chrome hand us a one-tap install.
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
addEventListener('appinstalled', () => { installButton.hidden = true; });
installButton.hidden = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
installButton.onclick = () => {
  if (installPrompt) {
    installPrompt.prompt();
    installPrompt = null;
    return;
  }
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
  openSheet(t('Install app'), h('p', {}, t(apple
    ? 'Tap the Share button (the square with an arrow), then “Add to Home Screen”. Anything you already typed in the browser won’t carry over.'
    : 'Open your browser’s menu, then tap “Install app” or “Add to Home screen”.')));
};
document.getElementById('help').onclick = showHelp;
document.getElementById('lang').onclick = () => { state.lang = state.lang === 'el' ? 'en' : 'el'; commit(); };

navigator.serviceWorker?.register('sw.js');

/* ---------- Navigation ---------- */

const shiftDay = by => { day.setDate(day.getDate() + by); render(); };
document.getElementById('prev').onclick = () => shiftDay(-1);
document.getElementById('next').onclick = () => shiftDay(1);
document.getElementById('today').onclick = () => { day = new Date(); render(); };
for (const b of document.querySelectorAll('.tabs button')) {
  b.onclick = () => { state.tab = b.dataset.tab; commit(); };
}
render();
