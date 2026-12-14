// The same transparent line of ink is placed on the classic paper and on
// a plane in front of the 3D paper. Keep the original text for the reader.
export function inscription(text: string, redraw?: () => void) {
  const canvas = document.createElement('canvas')
  canvas.className = 'inscription'
  canvas.width = 512
  canvas.height = 128
  canvas.textContent = text
  canvas.setAttribute('aria-hidden', 'true')
  const pen = canvas.getContext('2d')!
  const family = getComputedStyle(document.documentElement).getPropertyValue('--pen')
  const line = text.trim().replace(/\s+/gu, ' ')
  const font = (size: number) => `400 ${size}px ${family}`
  function write() {
    pen.clearRect(0, 0, canvas.width, canvas.height)
    const width = 490
    pen.font = font(80)
    const size = Math.max(61, Math.min(80, (80 * width) / Math.max(1, pen.measureText(line).width)))
    pen.font = font(size)
    let phrase = line
    if (pen.measureText(phrase).width > width) {
      phrase = ''
      const chars =
        typeof Intl.Segmenter === 'function'
          ? Array.from(
              new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(line),
              (item) => item.segment,
            )
          : Array.from(line)
      for (const char of chars) {
        if (pen.measureText(phrase + char + '…').width > width) break
        phrase += char
      }
      phrase = phrase.trimEnd() + '…'
    }
    pen.save()
    pen.translate(canvas.width / 2, canvas.height / 2)
    pen.rotate(-0.031)
    pen.transform(1, 0, -0.075, 1, 0, 0)
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.fillStyle = '#31243a'
    pen.strokeStyle = pen.fillStyle
    pen.lineWidth = 1.2
    pen.strokeText(phrase, 0, 0, width)
    pen.fillText(phrase, 0, 0, width)
    pen.restore()
  }
  // Paint immediately with available system fonts, then refresh the same
  // texture when the web font has finished loading (even in reduced motion).
  write()
  void document.fonts
    .load('400 80px LetterInk', line)
    .then(() => {
      write()
      redraw?.()
    })
    .catch(() => {})
  return canvas
}
