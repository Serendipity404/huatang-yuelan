export interface Settings { imagePreviewEnabled: boolean; maxPreviewImages: number; concurrencyLimit: number; cacheEnabled: boolean; cacheSize: number; cacheTTL: number; networkTimeout: number; maxRetries: number; imageLoadTimeout: number; autoMarkFirstPost: boolean }
const KEY = 'SHT_PREVIEW_CONFIG'
export const defaults: Settings = { imagePreviewEnabled: true, maxPreviewImages: 4, concurrencyLimit: 6, cacheEnabled: true, cacheSize: 500, cacheTTL: 3600000, networkTimeout: 5000, maxRetries: 2, imageLoadTimeout: 200, autoMarkFirstPost: false }
export function getSettings(): Settings { try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { ...defaults } } }
export function saveSettings(patch: Partial<Settings>) { localStorage.setItem(KEY, JSON.stringify({ ...getSettings(), ...patch })) }
export const keys = { read: 'sht-read-posts', keyword: '98tang_keyword_filter', keywordLists: 'sht-keyword-lists', filteredForums: 'sht-filtered-forums', hidePosts: 'sht-hide-posts-enabled', width: 'SHT_WIDTH_MODE', gear: 'SHT_IMAGE_ACCEL_GEAR', proxy: 'SHT_IMAGE_PROXY_URL', enabled: 'SHT_IMAGE_ACCELERATION_ENABLED' } as const
export function getFilteredForums(): string[] { try { const result: unknown = JSON.parse(localStorage.getItem(keys.filteredForums) || '[]'); return Array.isArray(result) ? result.map(String) : [] } catch { return [] } }
export function getGear(): 'off' | 'speed' { const gear = localStorage.getItem(keys.gear); if (gear === 'off' || gear === 'speed') return gear; return localStorage.getItem(keys.enabled) === 'true' && !!localStorage.getItem(keys.proxy) ? 'speed' : 'off' }
export function setGear(gear: 'off' | 'speed') { localStorage.setItem(keys.gear, gear); localStorage.setItem(keys.enabled, String(gear === 'speed')) }
export function setProxy(url: string) { if (url.trim()) localStorage.setItem(keys.proxy, url.trim().replace(/\/*$/, '/')); else { localStorage.removeItem(keys.proxy); setGear('off') } }
