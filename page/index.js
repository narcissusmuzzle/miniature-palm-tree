/**
 * «Задачи 2» (🧩) для Amazfit Bip Max: очередь задач из приложения LuvU613 (ОЧЕРЕДЬ -> ЗАДАЧИ) на часах, версия со строками.
 *
 *  - Один экран, прокрутки нет: пять равных строк, в них пять первых задач очереди (порядок = порядок очереди на телефоне).
 *    Строка: слева у самого края эмодзи вкладки (всегда по центру строки по вертикали), затем обычный горизонтальный текст шрифтом 34 до правого края (отступ 2 px).
 *    Цветных полосок нет (убраны в 1.0.8). Серого фона нет; между строками — белая линия на всю ширину списка. Размеры — в shared/layout.js.
 *  - Эмодзи из списка (T.EMOJI: 🏠 🍀 🔍 📖 🧬 💀 🤿 🎨 🩸 🎵 🎞️ 🧭 🤖 💊 🐿️ 🧠) внутри текста задачи рисуются маленькими картинками i0…i15.png между кусками текста.
 *  - Текст: одна строка стоит по центру строки по вертикали, две занимают её целиком. Первая строка переносится по словам, вторая
 *    заполняется знаками, сколько поместится, а остаток обрывается (без «…»). Больше двух строк не бывает.
 *  - Свайп вправо — обычный выход из приложения. Свайпы вверх, вниз и влево ничего не делают.
 *  - ВКЛАДКУ ВЫБИРАЕТ ЗАНЯТИЕ В «ТАЙМЕРЕ» (1.0.7), а не нажатия: обычное нажатие на строки и полоски ничего не делает. «Таймер» кладёт в общее хранилище часов
 *    номер вкладки по идущему занятию, здесь он читается раз в две секунды и при каждом открытии: нет занятия или 🏠 — первая вкладка (общий список очереди 📦),
 *    🤖 — вторая, 📖 — третья, 🧬 — четвёртая, 💀 — пятая, 🩸 — шестая (вторая…шестая — фильтры 1…5 страницы ОЧЕРЕДЬ на телефоне). Телефону уходит событие «qtab»
 *    (n = -1 — общий список, 0…4 — фильтры); он запоминает вкладку и присылает задачи этой вкладки в том порядке, в каком они стоят в ней на телефоне.
 *    Соответствие вкладок — shared/follow.js (FILTER_OF_TAB). Белые линии (над верхней строкой, между строками и под нижней) видны всегда.
 *  - ДОЛГОЕ нажатие на задачу — задача выполнена: пропадает с экрана сразу (место занимает следующая задача очереди), на телефон уходит
 *    событие «tdone» (пересылается, пока телефон не подтвердит; на телефоне задача становится выполненной, как при нажатии на цветные квадратики).
 *  - Какая вкладка сейчас открыта, знает телефон: список приходит именно этой вкладки (при открытии, после выполнения, при смене занятия в «Таймере»).
 *  - Список приходит с телефона при каждом открытии приложения (оно открывается заново при включении экрана) и в ответ на каждое
 *    событие, которое отправили часы. Последний список запоминается, поэтому без связи на экране остаётся то, что было.
 *  - Системная полоска сверху скрыта (setStatusBarVisible), прокрутка страницы заблокирована (setScrollLock), а место полоски занято
 *    приложением: весь экран сдвинут вверх на LIFT px — точно так же, как в приложении «Таймер» (см. DOWN ниже);
 *    по горизонтали всё сдвинуто влево на 23 px (SHIFT_X): 18 как в U613 Stat плюс ещё 5.
 *
 * Текст рисуют сами часы (системным шрифтом), а где переносить строку, считает страница: ширину строки узнаёт у часов (getTextLayout),
 * поэтому перенос и обрезка точно совпадают с тем, как строка будет нарисована. Часы не умеют менять содержимое готового виджета надёжно,
 * поэтому при любой смене экрана виджеты задач удаляются и создаются заново.
 */
import { BasePage } from '@zeppos/zml/base-page'
import { createWidget, deleteWidget, getTextLayout, widget, align, text_style, setStatusBarVisible } from '@zos/ui'
import { setScrollLock } from '@zos/page'
import { Vibrator } from '@zos/sensor'
import * as sensor from '@zos/sensor'
import { setWakeUpRelaunch } from '@zos/display'
import { LocalStorage } from '@zos/storage'
import * as inter from '@zos/interaction'
import * as lay from '../shared/layout'
import * as T from '../shared/tasks'
import * as fol from '../shared/follow'

const SEND_GAP = 15000          // как часто повторять отправку неподтверждённого события, мс
const SYNC_RETRY = 15000        // если телефон не ответил — как часто повторять запрос вкладки, мс
const FOLLOW_EVERY = 2          // как часто (в секундах) проверять, не сменилось ли занятие в «Таймере»
const SWIPE_EXIT = true         // true — свайп вправо закрывает приложение (обычное поведение часов)
const VIBRATE = true            // короткая вибрация при выполнении задачи
const FIT_MARGIN = 0            // дополнительный запас по ширине строки, px (отступ справа 2 px уже заложен в lay.fitWidth())

// Положение экрана по вертикали — то же число и тот же приём, что в приложении «Таймер» (page/index.js там).
// Система считает верхние 64 px полоской: если её просто скрыть, на её месте остаётся чёрная пустота, а низ страницы обрезается.
// Поэтому весь экран (514 px) рисуется со сдвигом вверх на LIFT, то есть в координатах страницы от y = -LIFT.
//
// ===== ВОТ ЭТО ЧИСЛО МЕНЯТЬ, ЧТОБЫ ДВИГАТЬ ВЕСЬ ЭКРАН ПО ВЕРТИКАЛИ =====
// DOWN — на сколько пикселей опустить весь экран от полностью поднятого положения. Допустимо от 0 до 64.
//   Сверху обрезано (первая карточка не видна целиком) — число БОЛЬШЕ, например 45.
//   Снизу обрезано (последняя карточка прижата к краю) — число МЕНЬШЕ, например 20. Больше ничего менять не надо.
const DOWN = 33
const LIFT = 64 - DOWN
const DY = -LIFT

// ===== СДВИГ ВСЕГО ЭКРАНА ПО ГОРИЗОНТАЛИ — то же число и тот же приём, что в U613 Stat (SHIFT_X там) =====
// Страница приложения на часах стоит правее центра экрана, поэтому всё рисуется со сдвигом влево: минус — влево, плюс — вправо, в пикселях.
//   Справа обрезано — число МЕНЬШЕ (например -27), слева обрезано — БОЛЬШЕ (например -19). Двигаются сразу все строки.
//   (В версии 1.0.1 было -18, как в U613 Stat; в 1.0.2 список сдвинут ещё на 5 px влево.)
const SHIFT_X = -23
const DX = SHIFT_X

// ---------------------------------------------------------------------------------------------------------------------

let ls = null
const mem = {}
const store = {
  getItem(k, d) {
    try { if (ls) { const v = ls.getItem(k, d); return v === undefined || v === null ? d : v } } catch (e) { fail('getItem ' + e) }
    return k in mem ? mem[k] : d
  },
  setItem(k, v) {
    mem[k] = v
    try { if (ls) ls.setItem(k, v) } catch (e) { fail('setItem ' + e) }
  }
}

// Ошибки показываем на экране (а не оставляем чёрный экран): без этого на часах их не увидеть
let failed = 0
function fail(msg) {
  failed++
  if (failed > 3) return
  try {
    createWidget(widget.FILL_RECT, { x: DX, y: DY, w: 432, h: 514, color: 0x300000 })
    createWidget(widget.TEXT, {
      x: DX + 12, y: DY + 12 + (failed - 1) * 150, w: 408, h: 140, color: 0xffffff, text_size: 22,
      align_h: align.LEFT, align_v: align.TOP, text_style: text_style.WRAP, text: 'Ошибка ' + failed + ': ' + String(msg).slice(0, 160)
    })
  } catch (e) { /* больше показать нечем */ }
}
function guard(name, f) {
  try { return f() } catch (e) { fail(name + ': ' + e); return undefined }
}

let ST = null            // состояние (хранится): задачи с телефона, сдвиг списка, неподтверждённые завершения
let me = null
let timer = null
let vib = null
let dyn = []             // виджеты задач на экране (удаляются и создаются заново при любой перерисовке)
let msgW = null          // надпись, когда задач нет
let inflight = false
let inflightAt = 0
let synced = false       // список с телефона уже приходил в этот раз
let linkFail = false     // последний запрос к телефону не удался
let tabSeq = 0           // номер последнего запроса вкладки: ответ на более ранний не применяется
let curFilter = null     // какая вкладка запрошена у телефона последней (null — ни одной или последний запрос не удался)
let followRetry = 0      // когда можно повторить неудавшийся запрос вкладки (мс)
let ticks = 0
const wrapCache = {}     // текст -> строки (одна или две)

function save() {
  try { store.setItem('st', T.serialize(ST)) } catch (e) { /* без сохранения продолжаем работать */ }
}

function vibrate(mode) {
  try {
    if (!vib) vib = new Vibrator()
    vib.start({ mode: mode })
  } catch (e) {
    try { vib.setMode({ mode: mode }); vib.start() } catch (e2) { /* нет вибромотора */ }
  }
}

function buzz() {
  if (!VIBRATE) return
  const m = sensor.VIBRATOR_SCENE_SHORT_LIGHT
  if (m === undefined) return
  vibrate(m)
}

/** Системная полоска сверху скрыта, прокрутка страницы заблокирована. */
function applyBar() {
  try { setStatusBarVisible(false) } catch (e) { /* не квадратный экран — полоски нет */ }
  try { setScrollLock({ lock: true }) } catch (e) { /* не критично */ }
}

// ---------------------------------------------------------------------------------------------------------------------
// Текст: ширина строки и перенос
// ---------------------------------------------------------------------------------------------------------------------

let estimate = false     // getTextLayout не работает — считаем ширину приблизительно
function measureRaw(s) {
  if (!estimate) {
    try {
      const r = getTextLayout(s, { text_size: lay.TEXT_SIZE, text_width: 4000, wrapped: 0 })
      if (r && typeof r.width === 'number') return r.width
    } catch (e) { /* ниже */ }
    estimate = true
  }
  return s.length * lay.TEXT_SIZE * 0.56
}

let spaceW = 0
/** Ширина пробела (считается один раз): разница между «а а» и «аа», чтобы не зависеть от того, как часы меряют пробелы на краях. */
function spaceWidth() {
  if (!spaceW) {
    spaceW = measureRaw('a a') - measureRaw('aa')
    if (!(spaceW > 0)) spaceW = lay.TEXT_SIZE * 0.3
  }
  return spaceW
}

/** Ширина строки: эмодзи из списка внутри текста занимают T.INL_ADV px каждое; без эмодзи — ширина текста, как раньше. */
function measure(s) { return T.lineWidth(s, measureRaw, spaceWidth()) }

/** Строки задачи (одна или две): считаются один раз на каждый текст. */
function linesOf(task) {
  let l = wrapCache[task.x]
  if (!l) {
    l = T.wrapText(task.x, lay.fitWidth() - FIT_MARGIN, measure)
    wrapCache[task.x] = l
  }
  return l
}

// ---------------------------------------------------------------------------------------------------------------------
// Рисование
// ---------------------------------------------------------------------------------------------------------------------

function clearDyn() {
  for (let k = 0; k < dyn.length; k++) {
    try { deleteWidget(dyn[k]) } catch (e) { /* уже удалён */ }
  }
  dyn = []
  if (msgW) {
    try { deleteWidget(msgW) } catch (e) { /* уже удалён */ }
    msgW = null
  }
}

function rect(r, color) {
  dyn.push(createWidget(widget.FILL_RECT, { x: r.x + DX, y: r.y + DY, w: r.w, h: r.h, color: color }))
}

/** Одна строка задачи i: эмодзи по центру, одна или две строки текста по центру. Фона и цветной полоски у строки нет. */
function drawRow(i, task, lines) {
  if (task.e >= 0) {
    const r = lay.emojiRect(i)
    dyn.push(createWidget(widget.IMG, { x: r.x + DX, y: r.y + DY, w: r.w, h: r.h, src: 'e' + task.e + '.png' }))
  }
  for (let k = 0; k < lines.length; k++) {
    if (!lines[k]) continue
    const r = lay.lineRect(i, k, lines.length)
    if (!T.hasEmoji(lines[k])) {
      dyn.push(createWidget(widget.TEXT, {
        x: r.x + DX, y: r.y + DY, w: r.w, h: r.h, color: lay.TEXT_COLOR, text_size: lay.TEXT_SIZE,
        align_h: align.LEFT, align_v: align.CENTER_V, text: lines[k]
      }))
      continue
    }
    // в строке есть эмодзи: куски текста и картинки эмодзи подряд слева направо (раскладка та же, по которой считался перенос)
    const segs = T.layoutLine(lines[k], measureRaw, spaceWidth()).segs
    for (let q = 0; q < segs.length; q++) {
      const g = segs[q]
      if (g.e !== undefined) {
        dyn.push(createWidget(widget.IMG, {
          x: r.x + g.x + Math.round((T.INL_ADV - lay.INL_SIZE) / 2) + DX, y: r.y + Math.round((r.h - lay.INL_SIZE) / 2) + DY,
          w: lay.INL_SIZE, h: lay.INL_SIZE, src: 'i' + g.e + '.png'
        }))
      } else {
        dyn.push(createWidget(widget.TEXT, {
          x: r.x + g.x + DX, y: r.y + DY, w: Math.ceil(g.w) + 8, h: r.h, color: lay.TEXT_COLOR, text_size: lay.TEXT_SIZE,
          align_h: align.LEFT, align_v: align.CENTER_V, text: g.s
        }))
      }
    }
  }
}

/** Белая линия между строками i и i + 1: на всю ширину списка. */
function drawDivider(i) {
  rect(lay.dividerRect(i), lay.DIV_COLOR)
}

/**
 * Одна прозрачная кнопка на строку (создаётся после всех строк, чтобы лежать выше), на всю ширину строки.
 * Только долгое нажатие — задача выполнена. Обычное нажатие ничего не делает (с 1.0.7 вкладку выбирает занятие в «Таймере»).
 */
function drawButtons(i, task) {
  const id = task ? task.i : ''          // у пустой строки задачи нет: долгое нажатие ничего не делает
  const lp = () => { if (id) guard('долгое', () => me.done(id)) }
  const m = lay.mainBtnRect(i)
  dyn.push(createWidget(widget.BUTTON, {
    x: m.x + DX, y: m.y + DY, w: m.w, h: m.h, text: '',
    normal_src: 'tz' + m.h + '.png', press_src: 'tp' + m.h + '.png',
    longpress_func: lp               // обычного нажатия нет: вкладку выбирает занятие в «Таймере»
  }))
}

/** Надпись, когда задач нет: внутри первой строки (линии между строками остаются видны и через надпись не проходят). */
function showMessage(text) {
  const r = lay.rowRect(0)
  msgW = createWidget(widget.TEXT, {
    x: r.x + DX, y: r.y + DY, w: r.w, h: r.h, color: 0x8c8c8c, text_size: 34,
    align_h: align.CENTER_H, align_v: align.CENTER_V, text_style: text_style.WRAP, text: text
  })
}

function redraw() {
  clearDyn()
  const list = T.visibleTasks(T.shownTasks(ST))
  for (let k = 0; k < list.length; k++) {
    guard('строка ' + k, () => drawRow(k, list[k], linesOf(list[k])))
  }
  // надпись — до кнопок, чтобы кнопки лежали выше неё и ловили нажатия
  if (!list.length) {
    if (synced) showMessage('Очередь задач пуста')
    else if (linkFail) showMessage('Нет связи с телефоном')
    else showMessage('Загрузка…')
  }
  // белые линии видны всегда, есть задачи или нет: над верхней строкой, между пятью строками (четыре) и под нижней — всего шесть, все на всю ширину списка
  guard('линия сверху', () => rect(lay.topDividerRect(), lay.DIV_COLOR))
  for (let k = 0; k + 1 < lay.ROWS; k++) {
    guard('линия ' + k, () => drawDivider(k))
  }
  guard('линия снизу', () => rect(lay.dividerRect(lay.ROWS - 1), lay.DIV_COLOR))
  // кнопки на всех пяти строках, в том числе пустых
  for (let k = 0; k < lay.ROWS; k++) {
    guard('кнопка ' + k, () => drawButtons(k, list[k]))
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Жесты
// ---------------------------------------------------------------------------------------------------------------------

/** Свайпы. Возвращает true — «система, не обрабатывай». Вправо — обычный выход из приложения, остальные ничего не делают (прокрутки нет). */
function onSwipe(e) {
  if (e === inter.GESTURE_RIGHT) return !SWIPE_EXIT
  return true
}

function setupGestures() {
  try {
    inter.onGesture({
      callback: function (e) {
        const swipe = e === inter.GESTURE_RIGHT || e === inter.GESTURE_LEFT || e === inter.GESTURE_UP || e === inter.GESTURE_DOWN
        if (!swipe) return false
        return guard('жест', () => onSwipe(e))
      }
    })
  } catch (e) { /* без обработки жестов */ }
}

// ---------------------------------------------------------------------------------------------------------------------

/** Новый список с телефона (в ответе на запрос или на событие). */
function takeList(raw) {
  if (!Array.isArray(raw)) return
  const list = T.cleanTasks(raw)
  const changed = T.applyTasks(ST, list)
  save()
  if (changed) redraw()
}

Page(
  BasePage({
    onInit() {
      try { if (!ls) ls = new LocalStorage() } catch (e) { /* ошибка покажется в build */ }
      applyBar()   // полоска скрывается до построения экрана, чтобы страница сразу получила весь экран
    },

    build() {
      me = this
      guard('старт', () => { ls = new LocalStorage() })
      applyBar()
      guard('открытие', () => setWakeUpRelaunch({ relaunch: true }))   // при включении экрана приложение открывается заново и обновляет список
      ST = guard('состояние', () => T.restore(store.getItem('st', ''))) || T.newState()
      for (let k = 0; k < ST.pend.length; k++) ST.pend[k].tried = 0   // новое открытие: неподтверждённые завершения отправляются сразу, а не через SEND_GAP
      setupGestures()
      guard('экран', redraw)
      applyBar()   // ещё раз после построения: прокрутка заблокирована при любом размере содержимого
      guard('отправка', () => this.sendDue(Date.now()))
      curFilter = null
      guard('вкладка', () => this.follow(true))   // при каждом открытии (в том числе при включении экрана): вкладка по занятию в «Таймере»
      timer = setInterval(() => { guard('секунда', () => this.tick()) }, 1000)
    },

    onDestroy() {
      if (timer) { clearInterval(timer); timer = null }
      save()
    },

    tick() {
      const now = Date.now()
      ticks++
      if (ticks % FOLLOW_EVERY === 0) this.follow(false)   // занятие в «Таймере» сменилось — сменить вкладку
      if (ST.pend.length) this.sendDue(now)
    },

    /** Долгое нажатие на задачу: задача выполнена. Перерисовка — чуть позже, потому что кнопка, на которую нажали, сама удаляется. */
    done(taskId) {
      const now = Date.now()
      const id = T.complete(ST, taskId, now)
      if (!id) return
      buzz()
      save()
      setTimeout(() => { guard('экран', redraw) }, 40)
      this.sendDue(now)
    },

    /**
     * Вкладка по занятию в «Таймере» (1.0.7): читает, какое занятие идёт (нет занятия или 🏠 — первая вкладка, 🤖 — вторая, 📖 — третья, 🧬 — четвёртая,
     * 💀 — пятая, 🩸 — шестая), и, если вкладка не та, что уже запрошена, просит её у телефона. force — запросить в любом случае (открытие приложения).
     * Если телефон не ответил, повтор через SYNC_RETRY.
     */
    follow(force) {
      const now = Date.now()
      const n = fol.wantFilter()
      if (!force && n === curFilter) return
      if (!force && curFilter === null && now < followRetry) return
      curFilter = n
      this.pickTab(n)
    },

    /**
     * Запросить у телефона вкладку: n = 0…4 — фильтры 1…5 страницы ОЧЕРЕДЬ, n = -1 — общий список всей очереди (фильтры на телефоне снимаются).
     * Телефон запоминает вкладку и отвечает списком задач этой вкладки в её порядке (событие «qtab»). Нет связи — на экране остаётся прежний список.
     */
    pickTab(n) {
      const my = ++tabSeq
      const miss = () => {
        if (my !== tabSeq) return
        linkFail = true
        curFilter = null
        followRetry = Date.now() + SYNC_RETRY
        if (!T.shownTasks(ST).length) guard('экран', redraw)
      }
      this.request({ method: 'u613.send', params: { t: 'qtab', n: n } })
        .then((res) => {
          if (my !== tabSeq) return           // позже запросили другую вкладку — этот ответ устарел
          const r = res && res.ok ? res.reply : null
          if (r && r.t === 'tasks' && Array.isArray(r.q)) {
            const first = !synced
            synced = true
            linkFail = false
            takeList(r.q)
            if (first && !T.shownTasks(ST).length) guard('экран', redraw)   // «Загрузка…» → «Очередь задач пуста»
          } else miss()
        })
        .catch(miss)
    },

    /** Отправить телефону одно неподтверждённое завершение (по одному за раз). */
    sendDue(now) {
      if (inflight && now - inflightAt < 30000) return
      const owner = ST
      const d = T.due(owner, now, SEND_GAP)
      if (!d.length) return
      const target = d[0]
      target.tried = now
      inflight = true
      inflightAt = now
      const id = target.id
      this.request({ method: 'u613.send', params: { t: 'tdone', id: id, tid: target.tid, ts: target.ts } })
        .then((res) => {
          inflight = false
          const r = res && res.ok ? res.reply : null
          if (r && r.t === 'ack' && r.id === id) {
            T.ack(owner, id)
            synced = true
            linkFail = false
            if (Array.isArray(r.q)) takeList(r.q)
            else { save(); guard('экран', redraw) }
            this.sendDue(Date.now())
          }
        })
        .catch(() => { inflight = false })
    }
  })
)
