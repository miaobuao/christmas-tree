import { mount } from './app'
import { $, portrait } from './dom'
import { magic } from './magic'
import { camera, hang, illustrations } from './scene'

const { view, reset } = camera()
const fx = magic(view)
const app = mount({
  images: illustrations,
  play(effect) {
    reset()
    fx.play(effect)
  },
  place(items, open, latest) {
    hang(items, open)
    if (!latest) return
    reset()
    const branch = $<HTMLButtonElement>(`.ornament[data-id="${latest.id}"]`)
    if (!branch) return
    branch.classList.add('fresh')
    window.setTimeout(() => {
      const box = branch.getBoundingClientRect()
      fx.glitter(box.x + box.width / 2, box.y + box.height / 2)
    }, 740)
    window.setTimeout(() => branch.classList.remove('fresh'), 3000)
  },
})
portrait.addEventListener('change', app.render)
$('#world').addEventListener('click', (e) => {
  if (!(e.target as Element).closest('button')) fx.glitter(e.clientX, e.clientY)
})
$('#star').onclick = () => app.play('meteor')
