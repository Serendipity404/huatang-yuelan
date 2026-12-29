<script setup lang="ts">
import { ref } from 'vue'
import { getSettings, saveSettings, getGear, keys, setGear, setProxy } from '../services/config.ts'
import { testProxy } from '../services/image.ts'
const emit = defineEmits<{ close: [] }>()
const imagePreviewEnabled = ref(getSettings().imagePreviewEnabled)
const count = ref(getSettings().maxPreviewImages)
const auto = ref(getSettings().autoMarkFirstPost)
const proxy = ref(localStorage.getItem(keys.proxy) || '')
const gear = ref(getGear())
const status = ref('')
const busy = ref(false)
async function test() { busy.value = true; status.value = '测试中...'; status.value = await testProxy(proxy.value) ? '代理可用' : '代理测试失败'; busy.value = false }
function save() { if (proxy.value && !/^https?:\/\//i.test(proxy.value)) { status.value = '代理地址需以 http:// 或 https:// 开头'; return } const old = getSettings(), oldProxy = localStorage.getItem(keys.proxy) || '', oldGear = getGear(); saveSettings({ imagePreviewEnabled:imagePreviewEnabled.value, maxPreviewImages:count.value, autoMarkFirstPost:auto.value }); setProxy(proxy.value); setGear(proxy.value.trim() ? gear.value : 'off'); emit('close'); if (old.imagePreviewEnabled !== imagePreviewEnabled.value || old.maxPreviewImages !== count.value || old.autoMarkFirstPost !== auto.value || oldProxy !== (localStorage.getItem(keys.proxy) || '') || oldGear !== getGear()) location.reload() }
</script>
<template><div class="sht-modal-cover" role="dialog" aria-label="脚本设置" @click.self="emit('close')" @keydown.esc.stop="emit('close')"><section class="sht-dialog"><header><h3>脚本设置</h3><button type="button" class="sht-close" @click="emit('close')">×</button></header><div class="sht-option"><label for="sht-image-preview">开启图片预览</label><input id="sht-image-preview" v-model="imagePreviewEnabled" type="checkbox"></div><div class="sht-option"><strong>预览图张数</strong><div class="sht-choice"><label v-for="num in [3,4,5]" :key="num" :class="{ selected: count===num, disabled: !imagePreviewEnabled }"><input v-model.number="count" :disabled="!imagePreviewEnabled" type="radio" :value="num">{{ num }}</label></div></div><div class="sht-option"><label for="sht-auto-mark">自动标记最新帖已读（仅第一页）</label><input id="sht-auto-mark" v-model="auto" type="checkbox"></div><section class="sht-option-block"><strong>图片加速</strong><div class="sht-choice"><label :class="{selected:gear==='off'}"><input v-model="gear" type="radio" value="off">关 · 原图加载</label><label :class="{selected:gear==='speed', disabled:!proxy.trim()}"><input v-model="gear" type="radio" value="speed" :disabled="!proxy.trim()">开 · 代理加速</label></div><label for="sht-proxy-url">代理地址</label><div class="sht-input-line"><input id="sht-proxy-url" v-model="proxy" placeholder="输入代理服务地址"><button type="button" :disabled="busy" @click="test">测试</button></div><small>{{ status || '需自行部署或使用公益图片代理服务' }}</small></section><footer><button type="button" class="sht-primary" @click="save">保存设置</button><button type="button" @click="emit('close')">取消</button></footer></section></div></template>
