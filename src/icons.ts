// A single family of fine-line, 24-unit illustrations.
const strokes = {
  bell: '<path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 6-2.5 8h17c0-2-2.5-2-2.5-8ZM9.6 20a2.75 2.75 0 0 0 4.8 0M12 1v2"/>',
  save: '<path d="M12 2v13m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  eye: '<path d="M2 12c2-4 5.5-7 10-7s8 3 10 7c-2 4-5.5 7-10 7s-8-3-10-7Z"/><circle cx="12" cy="12" r="3.2"/>',
  eyeOff:
    '<path d="m3 3 18 18M9 5.5c1-.4 2-.5 3-.5 4.5 0 8 3 10 7a16 16 0 0 1-3 4M15 18.5c-1 .4-2 .5-3 .5-4.5 0-8-3-10-7a16 16 0 0 1 3-4m4 2a3.5 3.5 0 0 0 5 5"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4" transform="rotate(-10 12 12)"/><path d="M7 8.5h.1M15.5 7h.1M12 12h.1M8.5 17h.1M17 15.5h.1" stroke-width="2.9"/>',
  tree: '<path d="M12 2l-6 8h3l-5 6h4l-4 3h16l-4-3h4l-5-6h3ZM12 19v3"/>',
  key: '<circle cx="16" cy="8" r="5"/><path d="M12.5 11.5 3 21h4v-3h3v-3h2l2-2"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>',
  spin: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8m0-5v5h5"/><path d="m10 8 6 4-6 4Z" fill="currentColor"/>',
  pause: '<path d="M9 6v12M15 6v12" stroke-width="3"/>',
  share:
    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.55 6.8-4M8.6 13.45l6.8 4"/>',
  music:
    '<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="16" rx="3" ry="2.5"/>',
  musicOff:
    '<path d="M9 18V9m.2-4 11.3-2v12m-7.8-6.6L20 7M3 2l19 20"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><path d="M15 16.5q0 3 3.5 2.2"/>',
  full: '<path d="M8.5 4H4v4.5M15.5 4H20v4.5M4 15.5V20h4.5m7 0H20v-4.5"/>',
  exit: '<path d="M4 8h4V4m8 0v4h4M4 16h4v4m8 0v-4h4"/>',
  feather:
    '<path d="M6.7 17.5c-.3-1.4-.7-6 1.6-9C11.3 4.5 17.5 2.6 22 2c-.2 3.4-1.2 7.4-4.1 10.3l-4.5 1.2 2.4.9c-2.3 2.1-5.3 3.5-9.1 3.1ZM2 22 15.6 8.3M11.5 21H21"/><path fill="currentColor" stroke="none" d="m4 2 .9 2.4L7 5l-2.1.7L4 8l-.8-2.3L1 5l2.2-.6Z"/>',
  photo:
    '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.4" cy="9" r="1.8"/><path d="m3.5 17 4.6-4 3.8 3L17 10.7l3.8 3.8M12 16l1.5 1.3"/>',
  gift: '<rect x="2" y="8" width="20" height="4.5" rx="1"/><path d="M4 12.5V21h16v-8.5M12 8v13m0-13C6.4 8 4.6 6.6 5.4 4.3 6.4 1.6 11 2 12 8Zm0 0c5.6 0 7.4-1.4 6.6-3.7-1-2.7-5.6-2.3-6.6 3.7Z"/>',
  message: '<rect x="2" y="4.5" width="20" height="15" rx="2"/><path d="m3 6 9 7 9-7"/>',
  book: '<path d="M12 6C9 4.2 5 3.8 1.7 5v14c3.3-1.2 7.3-.8 10.3 1 3-1.8 7-2.2 10.3-1V5C19 3.8 15 4.2 12 6Zm0 0v14M5 8.3q2-.3 4 .5m-4 3q2-.3 4 .5"/>',
  focus:
    '<circle cx="12" cy="12" r="7.3"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r=".65" fill="currentColor"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  back: '<path d="m10 5-7 7 7 7M4 12h17"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4q0-1-1-1H5q-2 0-2 2v9q0 1 2 1"/>',
  snow: Array.from(
    { length: 6 },
    (_, i) => `<path transform="rotate(${60 * i} 12 12)" d="M12 12V1m-3 3 3 3 3-3"/>`,
  ).join(''),
  firework: Array.from(
    { length: 8 },
    (_, i) => `<path transform="rotate(${45 * i} 12 12)" d="M12 9V${i % 2 ? 6 : 5}m0-3v.5"/>`,
  ).join(''),
  aurora: '<path d="M2 13q6-10 10-4t10-4M2 18q6-10 10-4t10-4M2 22q6-10 10-4t10-4"/>',
  meteor:
    '<path d="m20 3-9 9m3-10L6 10m16-1-8 8M7 12l1.6 3.2 3.4 1.5-3.4 1.4L7 22l-1.6-3.9-3.4-1.4 3.4-1.5Z"/>',
}

export type Icon = keyof typeof strokes
export const icon = (name: Icon) => `<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.55"
 stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${strokes[name]}</svg>`
export function initIcons() {
  document
    .querySelectorAll<HTMLElement>('[data-icon]')
    .forEach((element) => element.insertAdjacentHTML('afterbegin', icon(element.dataset.icon as Icon)))
}
