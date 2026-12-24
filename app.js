const KEY = 'two-pillars';
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const EXERCISES = ['Back Squat', 'Bench Press', 'Deadlift', 'Overhead Press', 'Barbell Row', 'Pull-up', 'Chin-up', 'Dip', 'Romanian Deadlift', 'Leg Press', 'Lat Pulldown', 'Incline Dumbbell Press', 'Lateral Raise', 'Biceps Curl', 'Triceps Pushdown', 'Leg Curl', 'Leg Extension', 'Calf Raise'];

const state = {
  workouts: {}, // { 'YYYY-MM-DD': [{ name, sets: [{ weight, reps }] }] }
  food: {},     // { 'YYYY-MM-DD': [{ meal, name, grams, per100, kcal, protein, carbs, fat }] }
  goals: { kcal: 2200, protein: 150, carbs: 230, fat: 70 },
  unit: 'kg',
  tab: 'train',
  ...JSON.parse(localStorage.getItem(KEY) || '{}'),
};
let day = new Date();

const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const dateKey = (d = day) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const num = v => Math.max(0, parseFloat(String(v).replace(',', '.')) || 0);
const round = n => Math.round(n);
const shortDate = key => new Date(`${key}T12:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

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
  document.getElementById('today').textContent = dateKey() === today ? 'Today' : shortDate(dateKey());
  for (const b of document.querySelectorAll('.tabs button')) {
    b.setAttribute('aria-current', b.dataset.tab === state.tab ? 'page' : 'false');
  }
  view.replaceChildren(...(state.tab === 'train' ? trainView() : eatView()));
}

function commit() { save(); render(); }

function openSheet(title, ...body) {
  sheet.replaceChildren(
    h('div', { className: 'head' },
      h('strong', {}, title),
      h('button', { className: 'icon', ariaLabel: 'Close', onclick: () => sheet.close() }, '✕')),
    ...body.flat(Infinity));
  if (!sheet.open) sheet.showModal();
}

/* ---------- Training ---------- */

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const setText = s => `${s.weight || 0} ${state.unit} × ${s.reps || 0}`;

// Logged sessions of an exercise, newest first.
function history(name) {
  return Object.keys(state.workouts).sort().reverse().flatMap(date => {
    const sets = state.workouts[date]
      .filter(e => sameName(e.name, name))
      .flatMap(e => e.sets)
      .filter(s => s.reps);
    return sets.length ? [{ date, sets }] : [];
  });
}

function addExercise(raw) {
  const typed = raw.trim();
  if (!typed) return;
  const known = [...Object.values(state.workouts).flat().map(e => e.name), ...EXERCISES];
  const name = known.find(n => sameName(n, typed)) || typed;
  const last = history(name).find(s => s.date < dateKey());
  (state.workouts[dateKey()] ||= []).push({
    name,
    sets: [{ weight: last?.sets[0].weight || '', reps: '' }],
  });
  commit();
}

function exerciseCard(ex, index) {
  const list = state.workouts[dateKey()];
  const last = history(ex.name).find(s => s.date < dateKey());

  const field = (set, key, label, i) => h('input', {
    value: set[key], inputMode: key === 'reps' ? 'numeric' : 'decimal',
    ariaLabel: `${ex.name} set ${i + 1} ${label}`,
    placeholder: last?.sets[i]?.[key] ?? '–',
    oninput: e => { set[key] = e.target.value === '' ? '' : num(e.target.value); save(); },
    onfocus: e => e.target.select(),
  });

  return h('section', {},
    h('div', { className: 'head' },
      h('button', { className: 'title', onclick: () => showHistory(ex.name) }, ex.name),
      h('button', {
        className: 'icon', ariaLabel: `Remove ${ex.name}`,
        onclick: () => {
          if (ex.sets.some(s => s.reps) && !confirm(`Remove ${ex.name}?`)) return;
          list.splice(index, 1);
          if (!list.length) delete state.workouts[dateKey()];
          commit();
        },
      }, '✕')),
    last && h('div', { className: 'muted' }, `Last: ${last.sets.map(s => `${s.weight || 0}×${s.reps}`).join(', ')}`),
    h('div', { className: 'set cols' }, h('span'), h('span', {}, state.unit), h('span', {}, 'reps'), h('span')),
    ex.sets.map((set, i) => h('div', { className: 'set' },
      h('span', { className: 'muted' }, String(i + 1)),
      field(set, 'weight', 'weight', i),
      field(set, 'reps', 'reps', i),
      h('button', {
        className: 'icon', ariaLabel: `Remove set ${i + 1}`,
        onclick: () => { ex.sets.splice(i, 1); commit(); },
      }, '−'))),
    h('button', {
      className: 'add',
      onclick: () => { ex.sets.push({ ...(ex.sets.at(-1) || { weight: '', reps: '' }) }); commit(); },
    }, '+ Set'));
}

function showHistory(name) {
  const sessions = history(name);
  openSheet(name,
    sessions.length
      ? sessions.map(s => h('section', {},
          h('div', { className: 'muted' }, shortDate(s.date)),
          h('div', {}, s.sets.map(setText).join(', '))))
      : h('p', { className: 'empty' }, 'No sets logged yet.'));
}

function trainView() {
  const list = state.workouts[dateKey()] || [];
  const names = [...new Set([...Object.values(state.workouts).flat().map(e => e.name), ...EXERCISES])];
  const input = h('input', { placeholder: 'Add exercise', ariaLabel: 'Exercise name', list: 'exercises', autocomplete: 'off', enterKeyHint: 'done' });

  return [
    ...(list.length ? list.map(exerciseCard) : [h('p', { className: 'empty' }, 'No exercises yet.')]),
    h('form', { className: 'row', onsubmit: e => { e.preventDefault(); addExercise(input.value); } },
      input, h('button', { className: 'primary' }, 'Add')),
    h('datalist', { id: 'exercises' }, names.map(n => h('option', { value: n }))),
    h('div', { className: 'foot' }, h('button', {
      className: 'muted',
      onclick: () => { state.unit = state.unit === 'kg' ? 'lb' : 'kg'; commit(); },
    }, `Units: ${state.unit}`)),
  ];
}

/* ---------- Nutrition ---------- */

const macroLine = f => `P ${round(f.protein)} · C ${round(f.carbs)} · F ${round(f.fat)}`;
const scale = (per100, grams) => Object.fromEntries(Object.entries(per100).map(([k, v]) => [k, v * grams / 100]));
const bar = (value, goal) => h('div', { className: 'bar' }, h('i', { style: `width:${goal ? Math.min(100, value / goal * 100) : 0}%` }));

function eatView() {
  const entries = state.food[dateKey()] || [];
  const total = k => entries.reduce((sum, e) => sum + e[k], 0);
  const { goals } = state;
  const left = round(goals.kcal - total('kcal'));

  return [
    h('button', { className: 'summary', ariaLabel: 'Edit daily goals', onclick: editGoals },
      h('div', {}, h('span', { className: 'big' }, String(round(total('kcal')))), h('span', { className: 'muted' }, ` / ${goals.kcal} kcal`)),
      h('div', { className: 'muted' }, left >= 0 ? `${left} left` : `${-left} over`),
      bar(total('kcal'), goals.kcal),
      h('div', { className: 'macros' }, ['protein', 'carbs', 'fat'].map(k => h('div', {},
        h('div', { className: 'muted' }, k[0].toUpperCase() + k.slice(1)),
        bar(total(k), goals[k]),
        h('div', {}, `${round(total(k))} / ${goals[k]} g`))))),
    ...MEALS.map(meal => {
      const items = entries.filter(e => e.meal === meal);
      return h('section', {},
        h('div', { className: 'head' },
          h('span', { className: 'title' }, meal),
          h('span', { className: 'head' },
            items.length ? h('span', { className: 'muted' }, `${round(items.reduce((s, e) => s + e.kcal, 0))} kcal`) : null,
            h('button', { className: 'icon', ariaLabel: `Add to ${meal}`, onclick: () => addFood(meal) }, '+'))),
        items.map(entry => h('div', { className: 'item' },
          h('button', { onclick: () => editEntry(entry) },
            h('span', {}, entry.name, h('div', { className: 'muted' }, `${entry.grams ? `${entry.grams} g · ` : ''}${macroLine(entry)}`)),
            h('span', {}, String(round(entry.kcal)))),
          h('button', {
            className: 'icon', ariaLabel: `Remove ${entry.name}`,
            onclick: () => { state.food[dateKey()].splice(state.food[dateKey()].indexOf(entry), 1); commit(); },
          }, '✕'))));
    }),
  ];
}

const numberField = (label, name, value, required = false) =>
  h('label', {}, label, h('input', { name, value: value ?? '', inputMode: 'decimal', required }));

function form(submitLabel, onSubmit, ...children) {
  return h('form', {
    onsubmit: e => { e.preventDefault(); onSubmit(Object.fromEntries(new FormData(e.target))); },
  }, ...children, h('button', { className: 'primary' }, submitLabel));
}

function editGoals() {
  openSheet('Daily goals', form('Save', data => {
    for (const k in state.goals) state.goals[k] = round(num(data[k]));
    sheet.close();
    commit();
  },
  numberField('Calories (kcal)', 'kcal', state.goals.kcal, true),
  numberField('Protein (g)', 'protein', state.goals.protein, true),
  numberField('Carbs (g)', 'carbs', state.goals.carbs, true),
  numberField('Fat (g)', 'fat', state.goals.fat, true)));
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
  const field = numberField('Amount (g)', 'grams', start, true);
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
    name: data.name.trim() || 'Quick add', grams: null, per100: null,
    kcal: num(data.kcal), protein: num(data.protein), carbs: num(data.carbs), fat: num(data.fat),
  }),
  h('label', {}, 'Name', h('input', { name: 'name', value: food.name || '' })),
  h('div', { className: 'grid' },
    numberField('Calories', 'kcal', v('kcal'), true),
    numberField('Protein (g)', 'protein', v('protein')),
    numberField('Carbs (g)', 'carbs', v('carbs')),
    numberField('Fat (g)', 'fat', v('fat')))));
}

function editEntry(entry) {
  const onSave = changes => { Object.assign(entry, changes); sheet.close(); commit(); };
  if (entry.per100) amountSheet(entry, 'Save', onSave);
  else manualSheet('Edit food', entry, 'Save', onSave);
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
  return (await res.json()).hits.flatMap(p => {
    const n = p.nutriments || {};
    const kcal = n['energy-kcal_100g'];
    if (!p.product_name || kcal === undefined) return [];
    const brand = [p.brands].flat()[0]?.replace(/^\w\w:/, '');
    return [{
      name: brand ? `${p.product_name} (${brand})` : p.product_name,
      grams: Number(p.serving_quantity) || 100,
      per100: { kcal, protein: n.proteins_100g || 0, carbs: n.carbohydrates_100g || 0, fat: n.fat_100g || 0 },
    }];
  });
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
        ? amountSheet(food, `Add to ${meal}`, add)
        : manualSheet(meal, food, `Add to ${meal}`, add),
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
    status.textContent = q.length < 2 ? '' : 'Searching…';
    if (q.length < 2) return;
    timer = setTimeout(async () => {
      controller = new AbortController();
      const { signal } = controller;
      try {
        const found = await searchFoods(q, signal);
        if (signal.aborted) return;
        const names = new Set(mine.map(f => f.name.toLowerCase()));
        results.append(...found.filter(f => !names.has(f.name.toLowerCase())).map(row));
        status.textContent = results.children.length ? '' : 'Nothing found. Enter it manually.';
      } catch {
        if (!signal.aborted) status.textContent = 'Search is unavailable. Enter it manually.';
      }
    }, 400);
  };

  const input = h('input', { type: 'search', placeholder: 'Search food', ariaLabel: 'Search food', oninput: e => search(e.target.value) });
  openSheet(meal,
    h('div', { className: 'row' }, input,
      h('button', { className: 'primary', type: 'button', style: 'width:auto;margin:0', onclick: () => manualSheet(meal, { name: input.value }, `Add to ${meal}`, add) }, 'Manual')),
    status, results);
  search('');
  input.focus();
}

/* ---------- Help and install ---------- */

function showHelp() {
  const part = (title, ...lines) => [h('h3', {}, title), h('ul', {}, lines.map(l => h('li', {}, l)))];
  openSheet('How to use',
    part('Training',
      'Type an exercise and tap Add.',
      'Fill in weight and reps. Tap + Set for another.',
      'Tap the exercise name to see past workouts.'),
    part('Nutrition',
      'Tap the calorie number to set your daily goals.',
      'Tap + next to a meal, then search for your food.',
      'Can’t find it? Tap Manual and type it in.'),
    part('Good to know',
      'Use the arrows at the top to see other days.',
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
  openSheet('Install app', h('p', {}, apple
    ? 'Tap the Share button (the square with an arrow), then “Add to Home Screen”. Anything you already typed in the browser won\u2019t carry over.'
    : 'Open your browser’s menu, then tap “Install app” or “Add to Home screen”.'));
};
document.getElementById('help').onclick = showHelp;

/* ---------- Navigation ---------- */

const shiftDay = by => { day.setDate(day.getDate() + by); render(); };
document.getElementById('prev').onclick = () => shiftDay(-1);
document.getElementById('next').onclick = () => shiftDay(1);
document.getElementById('today').onclick = () => { day = new Date(); render(); };
for (const b of document.querySelectorAll('.tabs button')) {
  b.onclick = () => { state.tab = b.dataset.tab; commit(); };
}
render();
