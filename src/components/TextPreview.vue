<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { downloadText, parseTextLines } from '../services/attachment'
import type { Attachment } from '../services/extract'
const props = defineProps<{ attachment: Attachment }>()
const emit = defineEmits<{ close: [] }>()
const content = ref('正在下载并解析文件内容，请稍候...')
const message = ref('')
const lines = computed(() => parseTextLines(content.value))
async function load() { content.value = '正在下载并解析文件内容，请稍候...'; try { content.value = await downloadText(props.attachment.url, () => { content.value = '检测到跳转页面，正在请求真实地址...' }) } catch (e) { content.value = `预览失败：${e instanceof Error ? e.message : String(e)}\n建议直接点击链接下载查看。` } }
onMounted(load)
watch(() => props.attachment.url, load)
async function copy(linksOnly: boolean) { const text = linksOnly ? lines.value.flatMap(line => line.parts.filter(part => part.href).map(part => part.href!)).join('\n') : lines.value.map(line => line.parts.map(part => part.value).join('')).join('\n'); if (!text) { message.value = '未发现链接'; return } try { await navigator.clipboard.writeText(text); message.value = linksOnly ? '链接已复制' : '全文已复制' } catch { message.value = '复制失败' } setTimeout(() => message.value = '', 1800) }
</script>
<template><div class="sht-modal-cover sht-text-cover" @click.self="emit('close')"><div class="sht-text-container" role="dialog" :aria-label="attachment.name"><header><strong>{{ attachment.name }}</strong><button class="sht-close" @click="emit('close')">×</button></header><div class="sht-text-content"><div v-for="(line,index) in lines" :key="index" class="sht-text-line"><template v-for="(part,partIndex) in line.parts" :key="partIndex"><a v-if="part.href" :href="part.href" :class="['sht-text-link',part.kind]" target="_blank" rel="noopener noreferrer">{{ part.value }}</a><span v-else>{{ part.value }}</span></template></div></div><footer><span>{{ message }}</span><button @click="copy(true)">提取并复制链接</button><button @click="copy(false)">复制全文</button></footer></div></div></template>
