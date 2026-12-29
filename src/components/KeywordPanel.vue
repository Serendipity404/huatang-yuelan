<script setup lang="ts">
import { computed, ref } from 'vue'
import { FORUM_DATA } from '../features/search.ts'
import { addKeywords, clearKeywords, getKeywordLists, removeKeyword } from '../features/keyword.ts'

const emit = defineEmits<{ close: [] }>()
const scope = ref('global')
const input = ref('')
const lists = ref(getKeywordLists())
const words = computed(() => scope.value === 'global' ? lists.value.global : lists.value.forums[scope.value] || [])
const activeScope = () => scope.value === 'global' ? null : scope.value
function refresh() { lists.value = getKeywordLists() }
function add() { if (!addKeywords(input.value, activeScope()).length) return; input.value = ''; refresh() }
function remove(word: string) { removeKeyword(word, activeScope()); refresh() }
function clear() { if (!words.value.length || !window.confirm(`确定清空${scope.value === 'global' ? '全站' : '此板块'}的所有关键词吗？`)) return; clearKeywords(activeScope()); refresh() }
</script>
<template>
  <div class="sht-modal-cover" role="dialog" aria-label="关键词管理" @click.self="emit('close')" @keydown.esc.stop="emit('close')">
    <section class="sht-dialog sht-keyword-dialog">
      <header><h3>关键词屏蔽管理</h3><button type="button" class="sht-close" @click="emit('close')">×</button></header>
      <label class="sht-keyword-scope">作用范围
        <select v-model="scope">
          <option value="global">全站通用（所有板块及搜索页）</option>
          <optgroup v-for="group in FORUM_DATA" :key="group.group" :label="group.group">
            <option v-for="item in group.items" :key="item[0]" :value="String(item[0])">{{ item[1] }} ({{ item[0] }})</option>
          </optgroup>
        </select>
      </label>
      <p class="sht-keyword-help">当前范围内任意关键词命中即屏蔽；板块专用词只影响该板块及搜索结果中对应板块的帖子。关闭浏览器后仍会保留。</p>
      <label class="sht-keyword-entry">批量添加关键词
        <textarea v-model="input" rows="3" placeholder="每行一个，也可用空格、逗号分隔" @keydown.ctrl.enter.prevent="add" />
      </label>
      <button type="button" class="sht-primary sht-keyword-add" :disabled="!input.trim()" @click="add">添加关键词</button>
      <div class="sht-keyword-list-title"><strong>已保存关键词（{{ words.length }}）</strong><button type="button" v-if="words.length" @click="clear">清空当前范围</button></div>
      <div class="sht-keyword-list"><span v-if="!words.length" class="sht-keyword-empty">当前范围暂无关键词</span><span v-for="word in words" :key="word" class="sht-keyword-tag">{{ word }}<button type="button" :aria-label="`删除关键词 ${word}`" @click="remove(word)">×</button></span></div>
      <footer><button type="button" class="sht-primary" @click="emit('close')">完成</button></footer>
    </section>
  </div>
</template>
