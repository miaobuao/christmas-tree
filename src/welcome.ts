import { $, reduced } from './dom'

const curtain = $('#welcome')
const status = $('#welcome p')
const retry = $('#retry')
const trail = $('.trail')
const milestones = ['等候初雪', '收集星光', '铺开夜空', '唤醒松林', '点亮小镇', '挂起灯串', '圣诞树已点亮']
let opening = false

function step(index: number) {
  curtain.dataset.step = String(index)
  status.textContent = milestones[index]
  trail.setAttribute('aria-valuenow', String(index))
  trail.setAttribute('aria-valuetext', milestones[index])
  trail.style.setProperty('--lit', (index / (milestones.length - 1)) * 100 + '%')
}

export function loading(index: number) {
  step(index)
  // Give the browser a paint opportunity between large procedural meshes.
  // Hidden tabs must still be able to boot without animation frames.
  if (document.hidden || reduced.matches) return
  return new Promise<void>((resolve) => {
    const fallback = window.setTimeout(resolve, 55)
    requestAnimationFrame(() => {
      clearTimeout(fallback)
      resolve()
    })
  })
}

export function enter() {
  if (curtain.hidden || opening) return
  opening = true
  retry.hidden = true
  step(6)
  function finish() {
    curtain.hidden = true
    curtain.classList.remove('arrived')
    opening = false
  }
  if (reduced.matches) return finish()
  curtain.classList.add('arrived')
  window.setTimeout(finish, 590)
}

export function failed(message: string) {
  curtain.hidden = false
  status.textContent = message
  retry.hidden = false
  retry.onclick = () => location.reload()
}
