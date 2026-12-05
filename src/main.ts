import { createApp } from 'vue'
import App from './App.vue'
import './styles/preview.css'

function main() {
  if (!document.body || document.getElementById('sht-vue-root')) return
  const root = document.createElement('div')
  root.id = 'sht-vue-root'
  document.body.append(root)
  createApp(App).mount(root)
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', main, { once: true })
else main()
