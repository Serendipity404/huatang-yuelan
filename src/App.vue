<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { initRead } from './features/read.ts'
import { initPageState, initWidthMode } from './features/state.ts'
import { initNormal } from './features/normal.ts'
import { defaultForumSortUrl } from './features/forum.ts'
import { initSearch } from './features/search.ts'
import SettingsPanel from './components/SettingsPanel.vue'
import FilterPanel from './components/FilterPanel.vue'
import KeywordPanel from './components/KeywordPanel.vue'
import TextPreview from './components/TextPreview.vue'
import Lightbox from './components/Lightbox.vue'
import { isMobile, normalList, searchList } from './features/layout.ts'
import type { Attachment } from './services/extract.ts'
const settings = ref(false), filter = ref(false), keywordPanel = ref(false)
const attachment = ref<Attachment | null>(null)
const lightbox = ref<{ images: string[]; index: number } | null>(null)
const viewportUpdate = () => {
  const viewport = window.visualViewport
  document.documentElement.style.setProperty('--sht-vh', `${viewport?.height || window.innerHeight}px`)
  document.documentElement.style.setProperty('--sht-vtop', `${viewport?.offsetTop || 0}px`)
}
let previousOverflow = ''
watch(() => settings.value || filter.value || keywordPanel.value || Boolean(attachment.value), (open, wasOpen) => {
  if (open && !wasOpen) { previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden' }
  else if (!open && wasOpen) document.body.style.overflow = previousOverflow
})
const openSettings = () => settings.value = true
const openFilter = () => filter.value = true
const openKeywordPanel = () => keywordPanel.value = true
const openText = (e: Event) => attachment.value = (e as CustomEvent<Attachment>).detail
const openLightbox = (e: Event) => lightbox.value = (e as CustomEvent<{ images: string[]; index: number }>).detail
onMounted(() => {
  viewportUpdate()
  window.visualViewport?.addEventListener('resize', viewportUpdate)
  window.visualViewport?.addEventListener('scroll', viewportUpdate)
  window.addEventListener('resize', viewportUpdate)
  if (isMobile()) document.body.classList.add('sht-mobile')
  window.addEventListener('sht:settings', openSettings)
  window.addEventListener('sht:filter', openFilter)
  window.addEventListener('sht:keyword-panel', openKeywordPanel)
  window.addEventListener('sht:text', openText)
  window.addEventListener('sht:lightbox', openLightbox)
  initRead()
  initWidthMode()
  if (location.pathname.endsWith('search.php') && searchList()) {
    initPageState()
    initSearch()
  } else if (normalList()) {
    const defaultSort = defaultForumSortUrl(location.href)
    if (defaultSort) {
      location.replace(defaultSort.href)
      return
    }
    initPageState()
    initNormal()
  }
})
onUnmounted(() => { window.visualViewport?.removeEventListener('resize', viewportUpdate); window.visualViewport?.removeEventListener('scroll', viewportUpdate); window.removeEventListener('resize', viewportUpdate); window.removeEventListener('sht:settings', openSettings); window.removeEventListener('sht:filter', openFilter); window.removeEventListener('sht:keyword-panel', openKeywordPanel); window.removeEventListener('sht:text', openText); window.removeEventListener('sht:lightbox', openLightbox) })
</script>
<template><div class="sht-app"><SettingsPanel v-if="settings" @close="settings=false"/><FilterPanel v-if="filter" @close="filter=false"/><KeywordPanel v-if="keywordPanel" @close="keywordPanel=false"/><TextPreview v-if="attachment" :attachment="attachment" @close="attachment=null"/><Lightbox v-if="lightbox" :images="lightbox.images" :initial-index="lightbox.index" @close="lightbox=null"/></div></template>
