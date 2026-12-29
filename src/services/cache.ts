import { getSettings } from './config.ts'
export class PreviewCache<T> {
  private items = new Map<string, { data: T; time: number; priority: 'normal' | 'high' }>()
  get(key: string): T | undefined { const item = this.items.get(key); if (!item) return; if (Date.now() - item.time > (item.priority === 'high' ? 7200000 : getSettings().cacheTTL)) { this.items.delete(key); return } return item.data }
  set(key: string, data: T, priority: 'normal' | 'high' = 'normal') {
    const max = getSettings().cacheSize
    if (max <= 0) return
    this.items.delete(key)
    while (this.items.size >= max) {
      const oldestNormal = [...this.items].find(([, value]) => value.priority === 'normal')?.[0]
      const evictedKey = oldestNormal || this.items.keys().next().value
      if (evictedKey === undefined) break
      this.items.delete(evictedKey)
    }
    this.items.set(key, { data, time: Date.now(), priority })
  }
  clear() { this.items.clear() }
}
export class TaskQueue {
  private active = 0
  private queue: { run: () => void; cancel: (reason: Error) => void }[] = []
  constructor(private readonly limit: number) {}
  add<T>(operation: () => Promise<T>): Promise<T> { return new Promise((resolve, reject) => { const job = { run: () => { this.active++; Promise.resolve().then(operation).then(resolve, reject).finally(() => { this.active--; this.next() }) }, cancel: reject }; this.queue.push(job); this.next() }) }
  private next() { while (this.active < this.limit && this.queue.length) this.queue.shift()?.run() }
  clear() { for (const job of this.queue.splice(0)) job.cancel(new Error('Task cancelled')) }
}
