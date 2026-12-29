import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import monkey from 'vite-plugin-monkey'
import project from './package.json' with { type: 'json' }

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
      version: project.version,
      // Apply forum filters before first paint. Vue still waits for DOMContentLoaded.
      'run-at': 'document-start',
      match: ['https://*.sehuatang.net/*', 'https://*.sehuatang.org/*'],
      icon: projectIcon,
      license: 'MIT',
      $extra: {
        modified: '2026-12-29 Serendipity404 — 改进分页重试、弹窗键盘操作和发布流程。',
      },
      grant: ['GM_getValue', 'GM_setValue', 'GM_xmlhttpRequest'],
      connect: ['sehuatang.net', 'sehuatang.org', '*'],
    },
    build: { fileName: 'huatang-yuelan.user.js' },
  })],
})
