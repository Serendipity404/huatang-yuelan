import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import monkey from 'vite-plugin-monkey'

const projectLicense = readFileSync(new URL('./LICENSE', import.meta.url), 'utf8').trim()
const projectIcon = `data:image/svg+xml;base64,${Buffer.from(readFileSync(new URL('./assets/icon.svg', import.meta.url), 'utf8').trim()).toString('base64')}`
const vuePackage = import.meta.resolve('vue/package.json')
const vueLicense = readFileSync(new URL('./LICENSE', vuePackage), 'utf8').trim()

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        banner: `/*!\n${projectLicense}\n\nVue license\n${vueLicense}\n*/`,
      },
    },
  },
  plugins: [vue(), monkey({
    entry: 'src/main.ts',
    userscript: {
      name: '花堂悦览',
      namespace: 'https://github.com/Serendipity404',
      author: 'Serendipity404',
      description: '98堂[原色花堂]浏览增强：图片与附件预览、无缝翻页、搜索优化、关键词与板块过滤',
      version: '1.16.1',
      // Apply forum filters before first paint. Vue still waits for DOMContentLoaded.
      'run-at': 'document-start',
      match: ['https://*.sehuatang.net/*', 'https://*.sehuatang.org/*'],
      icon: projectIcon,
      license: 'MIT',
      $extra: {
        modified: '2026-12-23 Serendipity404 — 全新「夜宴」主题界面，重构设置、关键词、阅读器与移动端控件。',
      },
      grant: ['GM_getValue', 'GM_setValue', 'GM_xmlhttpRequest'],
      connect: ['sehuatang.net', 'sehuatang.org', '*'],
    },
    build: { fileName: 'huatang-yuelan.user.js' },
  })],
})
