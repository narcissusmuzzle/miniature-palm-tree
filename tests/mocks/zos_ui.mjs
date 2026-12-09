// Заглушка @zos/ui: записывает все созданные виджеты (globalThis.__W) вместо рисования.
globalThis.__W = globalThis.__W || []
let nextId = 1
export const widget = { FILL_RECT: 'FILL_RECT', IMG: 'IMG', TEXT: 'TEXT', BUTTON: 'BUTTON' }
export const align = { LEFT: 'L', CENTER_H: 'CH', CENTER_V: 'CV', TOP: 'T' }
export const text_style = { WRAP: 'WRAP' }
export const prop = { MORE: 'MORE', VISIBLE: 'VISIBLE' }
export function createWidget(type, props) {
  const w = { id: nextId++, type, props: { ...props }, alive: true }
  globalThis.__W.push(w)
  return w
}
export function deleteWidget(w) {
  if (!w || !w.alive) throw new Error('deleteWidget: нет такого виджета')
  w.alive = false
}
// ширина строки: полразмера шрифта на знак (14 px при размере 28, 17 px при размере 34)
export function getTextLayout(text, o) { const sz = (o && o.text_size) || 28; return { width: String(text).length * sz / 2, height: Math.round(sz * 1.2) } }
export function setStatusBarVisible(v) { globalThis.__STATUSBAR = v }
