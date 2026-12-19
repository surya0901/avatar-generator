import { STYLES, avatar, normalise } from './avatar.js';

const $ = (id) => document.getElementById(id);
const input = $('name');

// The page's whole state is in the URL, so any avatar can be shared as a link.
const params = new URLSearchParams(location.search);
const state = {
  name: params.get('name') ?? 'surya',
  style: params.get('style') in STYLES ? params.get('style') : 'grid',
  round: params.get('round') === '1',
};

function render() {
  // avatar() returns markup we generated ourselves, with the name escaped
  // inside it, so assigning it as HTML is safe.
  $('preview').innerHTML = avatar(state.name, { ...state, size: 208 });

  document.querySelectorAll('#styles button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.style === state.style));
  });

  // Small variations on the name, to show how far apart their avatars land.
  const base = normalise(state.name) || 'anonymous';
  const neighbours = [base, `${base}1`, `${base}2`, `${base}.`, base.slice(0, -1) || 'a', `${base}s`, base.split('').reverse().join(''), `${base}@mail.com`];
  $('wall').replaceChildren(
    ...[...new Set(neighbours)].map((name) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = avatar(name, { ...state, size: 80 });
      button.append(name); // appended as text
      button.addEventListener('click', () => update({ name }));
      return button;
    }),
  );

  const query = new URLSearchParams({ name: state.name, style: state.style, ...(state.round ? { round: '1' } : {}) });
  history.replaceState(null, '', `?${query}`);
}

function update(change) {
  Object.assign(state, change);
  if (input.value !== state.name) input.value = state.name;
  $('round').checked = state.round;
  render();
}

for (const style of Object.keys(STYLES)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.style = style;
  button.textContent = style;
  button.addEventListener('click', () => update({ style }));
  $('styles').append(button);
}

input.addEventListener('input', () => update({ name: input.value }));
$('round').addEventListener('change', (event) => update({ round: event.target.checked }));

function download(blob, extension) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `avatar-${(normalise(state.name) || 'anonymous').replace(/[^a-z0-9]+/g, '-')}.${extension}`;
  link.click();
  URL.revokeObjectURL(link.href);
}

$('svg').addEventListener('click', () => {
  download(new Blob([avatar(state.name, { ...state, size: 512 })], { type: 'image/svg+xml' }), 'svg');
});

// SVG to PNG: load the SVG as an image, draw it on a canvas, export the canvas.
$('png').addEventListener('click', () => {
  const size = 512;
  const image = new Image();
  const url = URL.createObjectURL(new Blob([avatar(state.name, { ...state, size })], { type: 'image/svg+xml' }));
  image.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d').drawImage(image, 0, 0, size, size);
    URL.revokeObjectURL(url);
    canvas.toBlob((blob) => download(blob, 'png'), 'image/png');
  };
  image.src = url;
});

$('link').addEventListener('click', async () => {
  await navigator.clipboard.writeText(location.href);
  $('link').textContent = 'Copied';
  setTimeout(() => ($('link').textContent = 'Copy link'), 1500);
});

update({});
