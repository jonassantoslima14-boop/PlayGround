// Conjunto de ícones vetoriais próprio, leve e sem dependências externas.
const P = {
  chevrons: '<path d="m5 5 6 7-6 7"/><path d="m13 5 6 7-6 7"/>',
  heal: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  shield: '<path d="M12 3 4.5 6v5.4c0 4.5 3.1 8 7.5 9.6 4.4-1.6 7.5-5.1 7.5-9.6V6z"/><path d="m8.5 12 2.4 2.4 4.6-4.8"/>',
  rapid: '<path d="M3 5h11l3 2-3 2H3z"/><path d="M3 11h8l3 2-3 2H3z"/><path d="M3 17h5l3 2-3 2H3z"/>',
  flame: '<path d="M12 2c1 4 5 5.5 5 10.2A5.2 5.2 0 0 1 6.8 12c0-2 .9-3.2 2.1-4.3.2 1.9 1.2 2.7 2 3.2.3-3.2-.8-5.8 1.1-8.9z"/><path d="M12 20.5c-1.7 0-3-1.1-3-2.7 0-1.6 1.3-2.6 3-4.5 1.7 1.9 3 2.9 3 4.5 0 1.6-1.3 2.7-3 2.7z" fill="currentColor" stroke="none" opacity=".45"/>',
  grenade: '<circle cx="10.5" cy="14.5" r="6"/><path d="M10.5 8.5V6h3"/><path d="M14.5 10 17 7.5M17.5 3v4M15.5 5h4"/>',
  ghost: '<path d="M5 20v-8.5a7 7 0 0 1 14 0V20l-2.3-2-2.4 2-2.3-2-2.4 2-2.3-2z"/><circle cx="9.5" cy="11" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.5" cy="11" r="1.2" fill="currentColor" stroke="none"/>',
  blink: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8.5 12h7M12.5 9l3 3-3 3"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
  arrowRight: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  chevronRight: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  users: '<path d="M16 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20"/><circle cx="9" cy="7" r="3.2"/><path d="M22 20v-1.5a4 4 0 0 0-3-3.8M16 3.8a3.2 3.2 0 0 1 0 6.2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  crown: '<path d="m3 7 5 4 4-7 4 7 5-4-1.7 10H4.7z"/><path d="M6.5 20.5h11"/>',
  fragment: '<path d="m12 2 7.5 6.5L12 22 4.5 8.5z"/><path d="M4.5 8.5h15M9 8.5 12 22l3-13.5M12 2 9 8.5M12 2l3 6.5"/>',
  gem: '<path d="m7 4-4 5 9 11 9-11-4-5z"/><path d="M3 9h18M9 4l3 16 3-16"/>',
  volume: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  volumeOff: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="m16 9 5 6M21 9l-5 6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  skull: '<path d="M12 3a8 8 0 0 0-8 8c0 2.8 1.4 5.2 3.6 6.6V20a1 1 0 0 0 1 1h6.8a1 1 0 0 0 1-1v-2.4A8 8 0 0 0 12 3z"/><circle cx="9" cy="11" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="11" r="1.4" fill="currentColor" stroke="none"/><path d="M10.5 21v-2.2M13.5 21v-2.2"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  pin: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6v3H9z"/>',
  backpack: '<path d="M6 9a6 6 0 0 1 12 0v11H6z"/><path d="M9 9V7a3 3 0 0 1 6 0v2M9 14h6v4H9z"/>',
  reload: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/>',
  swap: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
  medkit: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M12 11v6M9 14h6"/>',
  weapon: '<path d="M2 10h14l2-2 4 1v3h-5l-2 3h-4l1-3H8l-2 3H3l2-3H2z"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  logout: '<path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M15 8l4 4-4 4M19 12H9"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  mouse: '<rect x="7" y="2" width="10" height="20" rx="5"/><path d="M12 6v4"/>',
  wifi: '<path d="M4 9a12 12 0 0 1 16 0M7 12.5a7.5 7.5 0 0 1 10 0M10 16a3 3 0 0 1 4 0"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
};

export function iconSvg(name, cls = '') {
  return `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (el.dataset.iconsDone) return;
    el.dataset.iconsDone = '1';
    el.insertAdjacentHTML('afterbegin', iconSvg(el.dataset.icon));
  });
}
