<script setup lang="ts">
import { ref } from 'vue'
import { FORUM_DATA } from '../features/search.ts'
import { getFilteredForums, keys } from '../services/config.ts'
const emit = defineEmits<{ close: [] }>()
const selected = ref(getFilteredForums())
const hide = ref(localStorage.getItem(keys.hidePosts) !== 'false')
function toggle(ids: string[]) { if (ids.every(id => selected.value.includes(id))) selected.value = selected.value.filter(id => !ids.includes(id)); else selected.value = [...new Set([...selected.value,...ids])] }
function save() { localStorage.setItem(keys.filteredForums,JSON.stringify(selected.value)); localStorage.setItem(keys.hidePosts,String(hide.value)); emit('close'); location.reload() }
</script>
<template><div class="sht-modal-cover" role="dialog" aria-label="搜索结果过滤" @click.self="emit('close')" @keydown.esc.stop="emit('close')"><section class="sht-dialog sht-filter-dialog"><header><h3>搜索结果过滤</h3><button type="button" class="sht-close" @click="emit('close')">×</button></header><div class="sht-option"><label for="sht-hide-posts">自动过滤隐藏帖（含回复可见、权限不足等）</label><input id="sht-hide-posts" v-model="hide" type="checkbox"></div><p>勾选以下板块将从搜索结果中隐藏：</p><div class="sht-forum-grid"><div v-for="group in FORUM_DATA" :key="group.group" class="sht-forum-group"><strong>{{ group.group }}</strong><button type="button" @click="toggle(group.items.map(item=>String(item[0])))">{{ group.items.every(item=>selected.includes(String(item[0])))?'取消全选':'全选' }}</button><div class="sht-forum-items"><label v-for="item in group.items" :key="item[0]"><input v-model="selected" type="checkbox" :value="String(item[0])">{{ item[1] }}</label></div></div></div><footer><button type="button" class="sht-primary" @click="save">应用设置</button><button type="button" @click="emit('close')">取消</button></footer></section></div></template>
