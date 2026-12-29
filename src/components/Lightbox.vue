<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
const props = defineProps<{ images: string[]; initialIndex: number }>()
const emit = defineEmits<{ close: [] }>()
const index = ref(props.initialIndex)
const image = computed(() => props.images[index.value] || '')
const stage = ref<HTMLElement | null>(null)
const picture = ref<HTMLImageElement | null>(null)
const scale = ref(1), x = ref(0), y = ref(0)
const imageStyle = computed(() => ({ transform: `translate(${x.value}px, ${y.value}px) scale(${scale.value})` }))
type Point = { x: number; y: number }
type Gesture =
  | { type: 'single'; start: Point; x: number; y: number; pan: boolean }
  | { type: 'pinch'; distance: number; center: Point; scale: number; x: number; y: number }
let gesture: Gesture | null = null
let interacted = false
let lastInteraction = -Infinity
let lastWheel = 0
let previousOverflow = ''
let resizeObserver: ResizeObserver | undefined
const point = (touch: Touch): Point => ({ x: touch.clientX, y: touch.clientY })
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value))
function constrain() {
  if (!stage.value || !picture.value) {
    return
  }
  x.value = clamp(x.value, Math.max(0, (picture.value.offsetWidth * scale.value - stage.value.clientWidth) / 2))
  y.value = clamp(y.value, Math.max(0, (picture.value.offsetHeight * scale.value - stage.value.clientHeight) / 2))
}
function reset() {
  scale.value = 1; x.value = 0; y.value = 0; gesture = null
}
function prevent(event: TouchEvent) {
  if (event.cancelable) {
    event.preventDefault()
  }
}
function markInteraction() { interacted = true; lastInteraction = Date.now() }
function begin(touches: TouchList) {
  if (touches.length >= 2) {
    const rect = stage.value?.getBoundingClientRect()
    if (!rect) {
      return
    }
    const a = point(touches[0]), b = point(touches[1])
    gesture = {
      type: 'pinch', distance: distance(a, b),
      center: { x: (a.x + b.x) / 2 - rect.left - rect.width / 2, y: (a.y + b.y) / 2 - rect.top - rect.height / 2 },
      scale: scale.value, x: x.value, y: y.value,
    }
    markInteraction()
  } else if (touches.length === 1) {
    gesture = { type: 'single', start: point(touches[0]), x: x.value, y: y.value, pan: scale.value > 1 || interacted }
  } else {
    gesture = null
  }
}
function touchStart(event: TouchEvent) {
  if (event.target instanceof Element && event.target.closest('button')) {
    return
  }
  if (event.touches.length === 1) {
    interacted = false
  }
  begin(event.touches)
  if (event.touches.length >= 2) {
    prevent(event)
  }
}
function touchMove(event: TouchEvent) {
  if (event.target instanceof Element && event.target.closest('button')) {
    return
  }
  prevent(event)
  if (!gesture || (event.touches.length >= 2 && gesture.type !== 'pinch')) {
    begin(event.touches)
  }
  if (!gesture) {
    return
  }
  if (gesture.type === 'pinch' && event.touches.length >= 2) {
    const rect = stage.value?.getBoundingClientRect()
    if (!rect) {
      return
    }
    const a = point(event.touches[0]), b = point(event.touches[1])
    const center = { x: (a.x + b.x) / 2 - rect.left - rect.width / 2, y: (a.y + b.y) / 2 - rect.top - rect.height / 2 }
    scale.value = Math.max(1, Math.min(5, gesture.scale * distance(a, b) / (gesture.distance || 1)))
    const ratio = scale.value / gesture.scale
    x.value = center.x - (gesture.center.x - gesture.x) * ratio
    y.value = center.y - (gesture.center.y - gesture.y) * ratio
    constrain(); markInteraction()
  } else if (gesture.type === 'single' && event.touches.length === 1) {
    const current = point(event.touches[0])
    const dx = current.x - gesture.start.x, dy = current.y - gesture.start.y
    if (Math.hypot(dx, dy) > 8) {
      markInteraction()
    }
    if (gesture.pan) { x.value = gesture.x + dx; y.value = gesture.y + dy; constrain() }
  }
}
function touchEnd(event: TouchEvent) {
  if (event.target instanceof Element && event.target.closest('button')) {
    return
  }
  if (gesture?.type === 'pinch' || interacted) {
    lastInteraction = Date.now()
  }
  if (event.touches.length) {
    begin(event.touches)
    return
  }
  const finished = gesture
  gesture = null
  if (finished?.type !== 'single' || finished.pan || event.changedTouches.length !== 1) {
    return
  }
  const end = point(event.changedTouches[0])
  const dx = end.x - finished.start.x, dy = end.y - finished.start.y
  if (Math.hypot(dx, dy) > 8) {
    markInteraction()
  }
  if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    markInteraction(); move(dx < 0 ? 1 : -1)
  }
}
function touchCancel() { gesture = null; markInteraction() }
function tapClose(event: MouseEvent) {
  const target = event.target
  if (target !== event.currentTarget && target !== stage.value && target !== picture.value) {
    return
  }
  if (Date.now() - lastInteraction > 400) {
    emit('close')
  }
}
function move(amount: number) {
  reset()
  if (props.images.length) {
    index.value = (index.value + amount + props.images.length) % props.images.length
  }
}
function key(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    emit('close')
  } else if (event.key === 'ArrowLeft') {
    move(-1)
  } else if (event.key === 'ArrowRight') {
    move(1)
  }
}
function wheel(event: WheelEvent) {
  event.preventDefault()
  if (Date.now() - lastWheel < 180 || props.images.length <= 1) {
    return
  }
  lastWheel = Date.now()
  const value = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX
  if (value) {
    move(value > 0 ? 1 : -1)
  }
}
function resize() { gesture = null; constrain() }
onMounted(() => {
  previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'
  document.addEventListener('keydown', key)
  window.addEventListener('resize', resize)
  window.visualViewport?.addEventListener('resize', resize)
  const stageElement = stage.value
  if (stageElement && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(stageElement)
  }
})
onUnmounted(() => {
  document.body.style.overflow = previousOverflow
  document.removeEventListener('keydown', key)
  window.removeEventListener('resize', resize)
  window.visualViewport?.removeEventListener('resize', resize)
  resizeObserver?.disconnect()
})
watch([() => props.images, () => props.initialIndex], () => { index.value = props.initialIndex; reset() })
watch(index, reset, { flush: 'sync' })
</script>
<template>
  <div class="sht-lightbox" role="dialog" aria-label="图片预览" @click="tapClose" @keydown.esc.stop="emit('close')" @wheel.prevent="wheel" @touchstart="touchStart" @touchmove="touchMove" @touchend="touchEnd" @touchcancel="touchCancel">
    <div ref="stage" class="sht-lightbox-stage">
      <img ref="picture" :key="image" :src="image" :style="imageStyle" alt="预览图" draggable="false" @load="constrain">
    </div>
    <div v-if="images.length>1" class="sht-image-counter">{{ index+1 }} / {{ images.length }}</div>
    <button type="button" v-if="images.length>1" class="sht-lightbox-prev" title="上一张" @click="move(-1)">‹</button>
    <button type="button" v-if="images.length>1" class="sht-lightbox-next" title="下一张" @click="move(1)">›</button>
    <button type="button" class="sht-lightbox-close" title="关闭" @click="emit('close')">×</button>
  </div>
</template>
