import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import monkey from 'vite-plugin-monkey'

const projectLicense = readFileSync(new URL('./LICENSE', import.meta.url), 'utf8').trim()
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
      name: '98堂-预览',
      namespace: 'https://github.com/Serendipity404',
      author: 'Serendipity404',
      description: '98堂[原色花堂]增强：图片预览-无缝翻页-搜索页优化-普通页/搜索页关键词过滤',
      version: '1.15.0',
      match: ['https://*.sehuatang.net/*', 'https://*.sehuatang.org/*'],
      icon: 'https://www.google.com/s2/favicons?sz=64&domain=sehuatang.org',
      license: 'MIT',
      $extra: {
        modified: '2026-12-06 Serendipity404 — 更新 GitHub 发布元数据。',
      },
      grant: ['GM_getValue', 'GM_setValue', 'GM_xmlhttpRequest'],
      connect: ['sehuatang.net', 'sehuatang.org', '*'],
    },
    build: { fileName: '98tools.user.js' },
  })],
})
