import { $, reduced } from './dom'

const curtain = $('#welcome')
const status = $('#welcome p')
const retry = $('#retry')
const trail = $('.trail')
const milestones = ['等候初雪', '收集星光', '铺开夜空', '唤醒松林', '点亮小镇', '挂起灯串', '圣诞树已点亮']
let opening = 0
let recovery = 0
retry.onclick = () => location.reload()

function step(index: number) {
  curtain.dataset.step = String(index)
  status.textContent = milestones[index]
  trail.setAttribute('aria-valuenow', String(index))
  trail.setAttribute('aria-valuetext', milestones[index])
  trail.style.setProperty('--lit', (index / (milestones.length - 1)) * 100 + '%')
}

export function loading(index: number) {
  if (!recovery) step(index)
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
  clearTimeout(recovery)
  recovery = 0
  retry.hidden = true
  step(6)
  function finish() {
    curtain.hidden = true
    curtain.classList.remove('arrived')
    opening = 0
  }
  if (reduced.matches) return finish()
  curtain.classList.add('arrived')
  opening = window.setTimeout(finish, 590)
}

export function recovering() {
  clearTimeout(opening)
  opening = 0
  curtain.classList.remove('arrived')
  curtain.hidden = false
  retry.hidden = true
  status.textContent = '正在恢复 3D 画面，请稍候…'
  trail.removeAttribute('aria-valuenow')
  trail.setAttribute('aria-valuetext', status.textContent)
  clearTimeout(recovery)
  recovery = window.setTimeout(() => {
    failed('恢复画面需要一点时间，可以继续等候或重新加载。')
  }, 6000)
}

export function failed(message: string) {
  curtain.hidden = false
  status.textContent = message
  retry.hidden = false
}
