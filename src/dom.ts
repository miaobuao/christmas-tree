export function $<T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document): T {
  return root.querySelector<T>(selector)!
}

export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
export const portrait = window.matchMedia('(aspect-ratio <= 4/5)')
export const cap = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

let notification = 0
export function toast(message: string, ms = 2700) {
  const box = $('#notice')
  box.textContent = message
  box.classList.add('on')
  clearTimeout(notification)
  notification = window.setTimeout(() => box.classList.remove('on'), ms)
}
