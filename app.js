function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    document.querySelector('#storage').textContent = 'Browser storage is unavailable. Changes may be lost when you reload.';
  }
}
const form = document.querySelector('#log');
const metric = document.querySelector('#metric');
const chart = document.querySelector('#chart');
const notice = document.querySelector('#notice');
const entries = load('wellness-log', {});
function dateKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')].join('-');
}
form.elements.date.value = dateKey(new Date());
function hydrate() {
  const entry = entries[form.elements.date.value];
  for (const key of ['steps', 'sleep', 'water']) form.elements[key].value = entry?.[key] ?? '';
  render();
}
function render() {
  const end = form.elements.date.value;
  if (!end) {
    chart.replaceChildren();
    return;
  }
  const rows = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(end + 'T12:00:00');
    date.setDate(date.getDate() - 6 + index);
    return { date, value: entries[dateKey(date)]?.[metric.value] };
  });
  const max = Math.max(1, ...rows.map(row => row.value ?? 0));
  chart.replaceChildren();
  for (const { date, value } of rows) {
    const row = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
      ' · ' + (value === undefined ? 'No entry' : value.toLocaleString());
    row.append(label);
    if (value !== undefined) {
      const bar = document.createElement('progress');
      bar.max = max;
      bar.value = value;
      bar.setAttribute('aria-label', label.textContent);
      row.append(bar);
    }
    chart.append(row);
  }
}
form.elements.date.onchange = hydrate;
metric.onchange = render;
form.onsubmit = event => {
  event.preventDefault();
  const { date, steps, sleep, water } = Object.fromEntries(new FormData(form));
  entries[date] = { steps: Number(steps), sleep: Number(sleep), water: Number(water) };
  save('wellness-log', entries);
  notice.textContent = 'Saved entry for ' + date;
  render();
};
document.querySelector('#export').onclick = () => {
  const csv = ['date,steps,sleep_hours,water_ml', ...Object.keys(entries).sort().map(date => {
    const { steps, sleep, water } = entries[date];
    return [date, steps, sleep, water].join(',');
  })].join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'healthtracker.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
hydrate();
