import { requireFixture } from './require-fixture.ts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import Lightbox from '../src/components/Lightbox.vue'

let mounted = false
let app: App, box: HTMLElement, img: HTMLImageElement, stage: HTMLElement
let close: ReturnType<typeof vi.fn<() => void>>
let props: { images: string[]; initialIndex: number; onClose: () => void }
type Position = [number, number]
function touch(type: string, positions: Position[], changed: Position[] = positions, target: Element = stage) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  const list = (points: Position[]) => points.map(([clientX, clientY], identifier) => ({ clientX, clientY, identifier }))
  Object.defineProperties(event, { touches: { value: list(positions) }, changedTouches: { value: list(changed) } })
  target.dispatchEvent(event)
  return event
}
function pinch(from: Position[], to: Position[]) { touch('touchstart', from); return touch('touchmove', to) }
async function checkTransform(expected: string) { await nextTick(); expect(img.style.transform).toBe(expected) }
beforeEach(() => {
  const mount = document.createElement('div'); document.body.append(mount)
  document.body.style.overflow = 'auto'
  close = vi.fn<() => void>()
  props = reactive({ images: ['one.jpg', 'two.jpg'], initialIndex: 0, onClose: close })
  app = createApp({ render: () => h(Lightbox, props) }); app.mount(mount); mounted = true
  box = requireFixture(mount.querySelector('.sht-lightbox'))
  stage = requireFixture(box.querySelector('.sht-lightbox-stage'))
  img = requireFixture(box.querySelector('img'))
  Object.defineProperties(stage, { clientWidth: { configurable: true, value: 300 }, clientHeight: { configurable: true, value: 400 } })
  vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 300, height: 400 } as DOMRect)
  Object.defineProperties(img, { offsetWidth: { value: 300 }, offsetHeight: { value: 200 } })
})
afterEach(() => { if (mounted) app.unmount(); document.body.innerHTML = ''; vi.restoreAllMocks(); vi.useRealTimers() })
it('双指仅改变图片变换、阻止默认手势，缩放范围为 1 到 5 倍', async () => {
  const event = pinch([[100, 200], [200, 200]], [[50, 200], [250, 200]])
  expect(event.defaultPrevented).toBe(true)
  await checkTransform('translate(0px, 0px) scale(2)')
  expect(box.style.transform).toBe('')
  touch('touchmove', [[-500, 200], [800, 200]])
  await checkTransform('translate(0px, 0px) scale(5)')
  touch('touchmove', [[145, 200], [155, 200]])
  await checkTransform('translate(0px, 0px) scale(1)')
  touch('touchend', [], [[145, 200], [155, 200]])
  img.click(); expect(close).not.toHaveBeenCalled()
})
it('以双指中心缩放，双指转单指拖动无跳跃、不切图且受边界约束', async () => {
  pinch([[150, 200], [250, 200]], [[100, 200], [300, 200]])
  await checkTransform('translate(-50px, 0px) scale(2)')
  touch('touchend', [[100, 200]], [[300, 200]])
  touch('touchmove', [[120, 200]])
  await checkTransform('translate(-30px, 0px) scale(2)')
  touch('touchmove', [[1000, 1000]])
  await checkTransform('translate(150px, 0px) scale(2)')
  touch('touchend', [], [[1000, 1000]])
  expect(img.getAttribute('src')).toBe('one.jpg')
  img.click(); expect(close).not.toHaveBeenCalled()
})
it('放大后新单指手势拖动，取消及缩回原大小后的同次手势都不切图', async () => {
  pinch([[100, 200], [200, 200]], [[0, 200], [300, 200]])
  touch('touchend', [], [[0, 200], [300, 200]])
  touch('touchstart', [[150, 200]])
  touch('touchmove', [[100, 150]])
  await checkTransform('translate(-50px, -50px) scale(3)')
  touch('touchcancel', [])
  touch('touchend', [], [[0, 150]]); await nextTick()
  expect(img.getAttribute('src')).toBe('one.jpg')
  img.click(); expect(close).not.toHaveBeenCalled()
  pinch([[0, 200], [300, 200]], [[125, 200], [175, 200]])
  await checkTransform('translate(0px, 0px) scale(1)')
  touch('touchend', [[125, 200]], [[175, 200]])
  touch('touchmove', [[0, 200]])
  touch('touchend', [], [[0, 200]]); await nextTick()
  expect(img.getAttribute('src')).toBe('one.jpg')
})
it('尺寸变化及图片加载后重新约束位移', async () => {
  pinch([[100, 200], [200, 200]], [[0, 200], [300, 200]])
  touch('touchend', [], [[0, 200], [300, 200]])
  touch('touchstart', [[150, 200]]); touch('touchmove', [[1000, 1000]])
  touch('touchend', [], [[1000, 1000]])
  await checkTransform('translate(300px, 100px) scale(3)')
  Object.defineProperties(stage, { clientWidth: { value: 700 }, clientHeight: { value: 800 } })
  window.dispatchEvent(new Event('resize'))
  await checkTransform('translate(100px, 0px) scale(3)')
  Object.defineProperty(stage, 'clientWidth', { value: 900 })
  img.dispatchEvent(new Event('load'))
  await checkTransform('translate(0px, 0px) scale(3)')
})
it('切图按钮、键盘及滚轮保留切图功能并重置缩放', async () => {
  pinch([[100, 200], [200, 200]], [[50, 200], [250, 200]])
  const button = requireFixture(box.querySelector<HTMLButtonElement>('.sht-lightbox-next'))
  touch('touchstart', [[10, 10]], undefined, button)
  touch('touchend', [], [[10, 10]], button)
  button.click(); await nextTick()
  img = requireFixture(box.querySelector('img'))
  await checkTransform('translate(0px, 0px) scale(1)')
  expect(img.getAttribute('src')).toBe('two.jpg')
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })); await nextTick()
  expect(requireFixture(box.querySelector('img')).getAttribute('src')).toBe('one.jpg')
  const wheel = new WheelEvent('wheel', { deltaY: 100, cancelable: true })
  box.dispatchEvent(wheel); await nextTick()
  expect(wheel.defaultPrevented).toBe(true)
  expect(requireFixture(box.querySelector('img')).getAttribute('src')).toBe('two.jpg')
  requireFixture(box.querySelector<HTMLButtonElement>('.sht-lightbox-close')).click()
  expect(close).toHaveBeenCalledOnce()
})
it('原始大小横滑切图且不误关闭，新点击可关闭；纵向拖动不切图', async () => {
  vi.useFakeTimers()
  touch('touchstart', [[200, 200]]); touch('touchmove', [[60, 205]])
  touch('touchend', [], [[60, 205]]); await nextTick()
  img = requireFixture(box.querySelector('img'))
  expect(img.getAttribute('src')).toBe('two.jpg')
  img.click(); expect(close).not.toHaveBeenCalled()
  vi.advanceTimersByTime(401)
  img.click(); expect(close).toHaveBeenCalledOnce()
  touch('touchstart', [[100, 100]]); touch('touchend', [], [[100, 200]]); await nextTick()
  expect(img.getAttribute('src')).toBe('two.jpg')
})
it('替换预览输入重置缩放和索引，卸载恢复滚动并移除键盘监听', async () => {
  pinch([[100, 200], [200, 200]], [[50, 200], [250, 200]])
  props.images = ['three.jpg', 'four.jpg']; props.initialIndex = 1
  await nextTick(); img = requireFixture(box.querySelector('img'))
  expect(img.getAttribute('src')).toBe('four.jpg')
  await checkTransform('translate(0px, 0px) scale(1)')
  expect(document.body.style.overflow).toBe('hidden')
  app.unmount(); mounted = false
  expect(document.body.style.overflow).not.toBe('hidden')
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  expect(close).not.toHaveBeenCalled()
})
