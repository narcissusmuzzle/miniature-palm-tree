// Общее хранилище «Таймера» (1.0.7): тест кладёт данные в globalThis.__SHARE ({ typed: { scope: {k: v} }, file: { имя: {k: v} }, throw: true — читать нельзя })
globalThis.__SHARE = globalThis.__SHARE || { typed: {}, file: {}, throw: false }
export class TypedStorage {
  constructor(appId, scope) {
    if (globalThis.__SHARE.throw) throw new Error('no share')
    this.d = (globalThis.__SHARE.typed[appId + ':' + scope]) || {}
  }
  getInt(k, d) { return k in this.d ? this.d[k] : d }
  getInt64(k, d) { return this.getInt(k, d) }
}
export class LocalStorage {
  constructor(appId, file) {
    if (globalThis.__SHARE.throw) throw new Error('no share')
    this.d = globalThis.__SHARE.file[appId + ':' + file]
  }
  isExisted() { return !!this.d }
  getItem(k, d) { return this.d && k in this.d ? this.d[k] : d }
}
