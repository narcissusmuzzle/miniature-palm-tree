/**
 * Какую вкладку очереди показывать (1.0.7): её определяет занятие, которое идёт в приложении «Таймер», а не нажатия.
 * «Таймер» (appId 1061363) пишет в общее хранилище Zepp OS номер вкладки 0…5 (группа «u613tab» / файл «u613tab.json»), здесь он читается.
 * Читаются оба хранилища, берётся то, где время записи (at) новее. Нет данных (Таймер ни разу не писал, хранилище недоступно) — считается, что занятия нет, то есть первая вкладка.
 */
import { TypedStorage, LocalStorage as SharedFile } from '@zos/share-storage'

export const TIMER_APP_ID = 1061363
export const SCOPE = 'u613tab'
export const FILE = 'u613tab.json'

/**
 * Вкладка «Таймера» (0 — нет занятия или 🏠, 1 — 🤖, 2 — 📖, 3 — 🧬, 4 — 💀, 5 — 🩸) -> номер для телефона (событие qtab):
 * первая вкладка — общий список очереди 📦 (-1), вторая… шестая — номера 1…5. (До 1.0.9 было 0…4: телефон по 0 показывает первую вкладку,
 * поэтому всё сдвигалось на одну: 🤖 показывал первую, 🩸 — пятую.)
 * Если на телефоне вкладки идут иначе, меняется только этот список.
 */
export const FILTER_OF_TAB = [-1, 1, 2, 3, 4, 5]

/** Вкладка 0…5, которую сейчас отдаёт «Таймер»; -1 — данных нет. */
export function readTab() {
  let best = -1
  let bestAt = -1
  try {
    const st = new TypedStorage(TIMER_APP_ID, SCOPE)
    const t = st.getInt('tab', -1)
    const at = st.getInt64('at', 0)
    if (t >= 0 && t <= 5 && at > bestAt) { best = t; bestAt = at }
  } catch (e) { /* нет такого хранилища */ }
  try {
    const sf = new SharedFile(TIMER_APP_ID, FILE)
    if (sf.isExisted()) {
      const t = sf.getItem('tab', -1)
      const at = sf.getItem('at', 0)
      if (typeof t === 'number' && t >= 0 && t <= 5 && at > bestAt) { best = t; bestAt = at }
    }
  } catch (e) { /* нет такого файла */ }
  return best
}

/** Номер для телефона по вкладке «Таймера» (нет данных — первая вкладка, общий список). */
export function filterFor(tab) {
  return tab >= 0 && tab < FILTER_OF_TAB.length ? FILTER_OF_TAB[tab] : FILTER_OF_TAB[0]
}

/** Что запросить у телефона прямо сейчас. */
export function wantFilter() { return filterFor(readTab()) }
