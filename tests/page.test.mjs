// Прогон настоящего page/index.js на заглушках API часов: экран, долгое нажатие, отправка на телефон.
// Запуск: node --import ./tests/register.mjs tests/page.test.mjs   (из папки приложения)
import assert from 'node:assert'
import * as lay from '../shared/layout.js'

let n = 0
async function t(name, f) { await f(); n++; console.log('ok  ' + name) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const alive = () => globalThis.__W.filter((w) => w.alive)
const buttons = () => alive().filter((w) => w.type === 'BUTTON')
const texts = () => alive().filter((w) => w.type === 'TEXT').map((w) => w.props.text)
const DY = -31
const DX = -23          // горизонтальный сдвиг: 18, как в U613 Stat, и ещё 5 влево
// «Таймер» отдаёт номер вкладки 0…5 по идущему занятию (общее хранилище); тест подставляет его
const timerTab = (tab, at) => { globalThis.__SHARE.typed['1061363:u613tab'] = { tab: tab, at: at || Date.now() } }

// телефон: tab — открытая вкладка очереди; у фильтров 0…5 свои списки (filters), tab = -1 — общий список всей очереди q
const phone = { q: [], got: [], online: true, tab: -1, filters: {}, view() { return this.tab < 0 ? this.q : (this.filters[this.tab] || []) } }
function task(i, e, x, c) { return { i: i, e: e, x: x, c: c } }
phone.q = [
  task('a', '🏠', 'найти электрика', [0, 0, 2]),
  task('b', '🧬', 'индекс 100 элементов', [2, 1, 0]),
  task('c', '🩸', 'запись текучки', [2, 0, 0]),
  task('d', '🏠', 'очень длинное название задачи на две строки', [0, 0, 1]),
  task('e', '📖', 'а'.repeat(90), [2, 1, 0]),
  task('f', '🏠', 'уборка в коридоре', [0, 0, 2]),
  task('g', '🍀', 'седьмая', [1, 1, 1]),
  task('h', '📦', 'восьмая', [0, 1, 2]),
  task('i', '🤿', 'девятая', [2, 2, 2]),
  task('j', '🎨', 'десятая', [2, 2, 2]),
  task('k', '💀', 'одиннадцатая', [0, 2, 0]),
  task('l', '🔍', 'двенадцатая', [0, 0, 0])
]
globalThis.__REQ = (p) => {
  phone.got.push(p)
  if (!phone.online) return Promise.reject(new Error('offline'))
  if (p.t === 'tasks') return Promise.resolve({ ok: true, reply: { t: 'tasks', q: phone.view(), n: phone.tab } })
  if (p.t === 'qtab') {
    phone.tab = p.n
    return Promise.resolve({ ok: true, reply: { t: 'tasks', q: phone.view(), n: phone.tab } })
  }
  if (p.t === 'tdone') {
    phone.q = phone.q.filter((x) => x.i !== p.tid)
    for (const k of Object.keys(phone.filters)) if (phone.filters[k]) phone.filters[k] = phone.filters[k].filter((x) => x.i !== p.tid)
    return Promise.resolve({ ok: true, reply: { t: 'ack', id: p.id, q: phone.view() } })
  }
  return Promise.resolve({ ok: false })
}
globalThis.Page = (o) => { globalThis.__PAGE = o }
await import('../page/index.js')
const page = globalThis.__PAGE

await t('запуск: полоска скрыта, прокрутка заблокирована, пять строк без серого фона и без цветных полосок, белые линии на всю ширину', async () => {
  page.onInit()
  page.build()
  await sleep(20)
  assert.equal(globalThis.__STATUSBAR, false)
  assert.equal(globalThis.__SCROLLLOCK, true)
  assert.equal(globalThis.__RELAUNCH, true)
  assert.equal(buttons().length, 5)                                   // только пять первых задач из двенадцати: пять кнопок (на всю строку)
  assert.equal(alive().filter((w) => w.type === 'FILL_RECT' && w.props.color === 0x1c1c1c).length, 0)   // серого фона нет
  const rows = [0, 1, 2, 3, 4].map(lay.rowRect)
  buttons().forEach((b, i) => {                                       // кнопка на всю ширину строки: 26…406
    assert.equal(b.props.x, 26 + DX); assert.equal(b.props.w, 380)
    assert.equal(b.props.y, rows[i].y + DY); assert.equal(b.props.h, rows[i].h)
    assert.equal(b.props.normal_src, 'tz' + rows[i].h + '.png')
    assert.equal(b.props.press_src, 'tp' + rows[i].h + '.png')
  })
  assert.equal(buttons()[0].props.y, 38 + DY)
  const last = buttons()[4]
  assert.equal(last.props.y - DY + last.props.h + 4, 474)             // нижняя граница списка
  const divs = alive().filter((w) => w.type === 'FILL_RECT' && w.props.color === 0xffffff)
  assert.equal(divs.length, 6)                                        // над верхней строкой, между пятью строками четыре, под нижней
  const exp = [lay.topDividerRect(), ...[0, 1, 2, 3].map((i) => lay.dividerRect(i)), lay.dividerRect(4)]
  divs.forEach((d, i) => {
    const r = exp[i]
    assert.deepEqual([d.props.x, d.props.y, d.props.w, d.props.h], [r.x + DX, r.y + DY, 380, 2])   // все на всю ширину списка
  })
  // верхняя линия: 1 px чёрного до первой строки (так же, как между строками); нижняя: 1 px от последней строки и до границы списка
  assert.equal(divs[0].props.y - DY, 35); assert.equal(divs[0].props.y + 2 - DY + 1, 38 + 0)
  const lastRow = lay.rowRect(4)
  assert.equal(divs[5].props.y - DY - (lastRow.y + lastRow.h), 1)
  assert.ok(divs[5].props.y - DY + 2 <= 474)
})

await t('цветных полосок нет: ни одного цветного прямоугольника, кроме белых линий', async () => {
  const rects = alive().filter((w) => w.type === 'FILL_RECT')
  assert.equal(rects.length, 6)
  assert.ok(rects.every((w) => w.props.color === 0xffffff))
  assert.equal(rects.filter((w) => w.props.w === 21).length, 0)
  assert.equal(alive().filter((w) => w.type === 'BUTTON' && w.props.w === 69).length, 0)   // и кнопок области сегментов нет
})

await t('текст: короткий — одна строка по центру строки по вертикали, длинный — две строки на всю высоту, без «…»', async () => {
  const tx = alive().filter((w) => w.type === 'TEXT')
  const one = tx.find((w) => w.props.text === 'найти электрика')       // 15 знаков помещаются в строку (332 px = 19 знаков по 17 px)
  const r0 = lay.lineRect(0, 0, 1)
  assert.deepEqual([one.props.x, one.props.y], [lay.textX() + DX, r0.y + DY])
  assert.equal(lay.textX(), 72)
  const row0 = lay.rowRect(0)
  assert.ok(Math.abs((one.props.y - DY + 20.5) - (row0.y + row0.h / 2)) <= 0.5)   // середина строки текста = середина строки задачи
  // задача d: две строки
  const two = tx.filter((w) => w.props.y - DY >= lay.rowRect(3).y && w.props.y - DY < lay.rowRect(3).y + lay.rowRect(3).h)
  assert.equal(two.length, 2)
  assert.equal(two[1].props.y - two[0].props.y, 41)
  assert.deepEqual(two.map((w) => w.props.text), ['очень длинное', 'название задачи на'])   // первая — по словам, вторая — по знакам
  // задача e (пятая): 90 одинаковых знаков — по 19 в обе строки (19 × 17 = 323 ≤ 332), остаток обрезан
  const f = tx.filter((w) => w.props.text.startsWith('а'))
  assert.deepEqual(f.map((w) => w.props.text.length), [19, 19])
  assert.ok(tx.every((w) => w.props.text_size === 34))                // шрифт 34
  const all = tx.map((w) => w.props.text)
  assert.ok(all.every((x) => !x.includes('…') && !x.includes('...')))
  assert.ok(all.every((x) => x.length * 17 <= 332))                   // каждая строка не шире 332 px: до правого края списка остаётся минимум 2 px
  assert.equal(all.includes('уборка в коридоре'), false)              // шестой задачи на экране нет
  assert.equal(all.includes('седьмая'), false)                        // седьмой тоже
})

await t('эмодзи: у левого края списка без отступа, по центру строки по вертикали', async () => {
  const e = alive().filter((w) => w.type === 'IMG')
  assert.equal(e.length, 5)
  assert.equal(e[0].props.src, 'e0.png')       // 🏠
  assert.equal(e[1].props.src, 'e4.png')       // 🧬
  e.forEach((w, i) => {
    const r = lay.rowRect(i)
    assert.equal(w.props.x, 26 + DX)
    assert.ok(Math.abs((w.props.y - DY + 19) - (r.y + r.h / 2)) <= 0.5)
  })
})

await t('жесты: прокрутки нет — свайпы вверх/вниз/влево ничего не делают; вправо — выход из приложения', async () => {
  const g = globalThis.__GESTURE
  const first = () => alive().filter((w) => w.type === 'TEXT')[0].props.text
  const count = () => alive().length
  const before = count()
  assert.equal(g('R'), false)                     // выход
  assert.equal(g('L'), true)
  assert.equal(g('U'), true)
  assert.equal(g('D'), true)
  assert.equal(first(), 'найти электрика')
  assert.equal(count(), before)                   // экран не перерисовывался
  assert.equal(texts().includes('седьмая'), false)
  page.onDestroy()
})

await t('долгое нажатие: задача пропадает, на телефон уходит tdone, после подтверждения список обновляется', async () => {
  globalThis.__W.length = 0
  phone.got.length = 0
  page.build()
  await sleep(20)
  const before = globalThis.__VIB || 0
  const nBtn = buttons().length
  buttons()[1].props.longpress_func()             // вторая карточка — задача b
  await sleep(120)
  assert.equal((globalThis.__VIB || 0), before + 1)
  const td = phone.got.filter((p) => p.t === 'tdone')
  assert.equal(td.length, 1)
  assert.equal(td[0].tid, 'b')
  assert.equal(phone.q.length, 11)
  assert.equal(buttons().length, nBtn)            // на экране снова пять задач: освободившееся место заняла следующая
  assert.ok(texts().includes('уборка в коридоре'))
  assert.equal(texts().includes('индекс 100 элементов'), false)
  page.onDestroy()
})

await t('нет связи: выполнение запоминается и пересылается, пока телефон не подтвердит', async () => {
  phone.online = false
  globalThis.__W.length = 0
  phone.got.length = 0
  page.build()
  await sleep(20)
  buttons()[0].props.longpress_func()             // задача a
  await sleep(120)
  assert.equal(texts().includes('найти электрика'), false)
  assert.equal(JSON.parse(globalThis.__LS.st).pend.length, 1)
  page.onDestroy()
  phone.online = true
  globalThis.__W.length = 0
  phone.got.length = 0
  page.build()
  await sleep(50)
  assert.equal(phone.got.filter((p) => p.t === 'tdone').length, 1)
  assert.equal(phone.q.find((x) => x.i === 'a'), undefined)
  assert.equal(JSON.parse(globalThis.__LS.st).pend.length, 0)
  page.onDestroy()
})

await t('пустая очередь: надпись', async () => {
  phone.q = []
  globalThis.__W.length = 0
  page.build()
  await sleep(30)
  assert.equal(buttons().length, 5)                                   // кнопки на всех строках
  assert.deepEqual(texts(), ['Очередь задач пуста'])
  const divs = alive().filter((w) => w.type === 'FILL_RECT' && w.props.color === 0xffffff)
  assert.equal(divs.length, 6)                                        // белые линии на месте, хотя задач нет (в том числе сверху и снизу)
  divs.forEach((d) => assert.deepEqual([d.props.x, d.props.w], [26 + DX, 380]))   // на всю ширину
  const msg = alive().find((w) => w.type === 'TEXT')
  const r0 = lay.rowRect(0)
  assert.deepEqual([msg.props.y, msg.props.h], [r0.y + DY, r0.h])    // надпись внутри первой строки
  // ни одна линия не пересекает надпись
  assert.ok(divs.every((d) => d.props.y >= msg.props.y + msg.props.h || d.props.y + d.props.h <= msg.props.y))
  page.onDestroy()
})

await t('вкладку выбирает занятие в «Таймере»: нет данных или 🏠 — общий список (-1), 🤖 — номер 1 (вторая вкладка), 📖 — 2, 🧬 — 3, 💀 — 4, 🩸 — 5 (шестая); обычные нажатия ничего не делают', async () => {
  phone.tab = -2
  phone.q = [task('a', '🏠', 'первая общая', [0, 0, 0]), task('b', '🧬', 'вторая общая', [1, 1, 1]), task('c', '🩸', 'третья общая', [2, 2, 2])]
  phone.filters = {
    1: [task('a', '🏠', 'первая общая', [0, 0, 0])],
    2: [task('c', '🩸', 'третья общая', [2, 2, 2]), task('a', '🏠', 'первая общая', [0, 0, 0])],   // свой порядок фильтра
    3: [],
    4: [task('b', '🧬', 'вторая общая', [1, 1, 1])],
    5: []
  }
  globalThis.__SHARE.typed = {}; globalThis.__SHARE.file = {}
  globalThis.__W.length = 0
  phone.got.length = 0
  page.build()                                                       // «Таймер» ещё ничего не записывал: считается, что занятия нет
  await sleep(40)
  assert.deepEqual(phone.got.filter((p) => p.t === 'qtab').map((p) => p.n), [-1])
  assert.equal(phone.got.filter((p) => p.t === 'tasks').length, 0)
  assert.deepEqual(texts(), ['первая общая', 'вторая общая', 'третья общая'])
  assert.equal(buttons().length, 5)
  // обычного нажатия нет ни на одной кнопке
  assert.ok(buttons().every((b) => b.props.click_func === undefined && typeof b.props.longpress_func === 'function'))
  // «Таймер» запустил 🤖: через пару секунд вторая вкладка (номер 1); потом 📖, 🧬, 💀, 🩸, потом 🏠 / ничего
  const steps = [[1, 1, ['первая общая']], [2, 2, ['третья общая', 'первая общая']], [3, 3, ['Очередь задач пуста']], [4, 4, ['вторая общая']], [5, 5, ['Очередь задач пуста']], [0, -1, ['первая общая', 'вторая общая', 'третья общая']]]
  for (const [tab, flt, txt] of steps) {
    phone.got.length = 0
    timerTab(tab)
    await sleep(2200)                                                // опрос раз в две секунды
    assert.deepEqual(phone.got.filter((p) => p.t === 'qtab').map((p) => p.n), [flt], 'вкладка ' + tab)
    assert.equal(phone.tab, flt)
    assert.deepEqual(texts(), txt)
  }
  // то же занятие — телефон не дёргается
  phone.got.length = 0
  timerTab(0)
  await sleep(2200)
  assert.equal(phone.got.filter((p) => p.t === 'qtab').length, 0)
  // читается и файл, если он новее
  globalThis.__SHARE.file['1061363:u613tab.json'] = { tab: 4, at: Date.now() + 1000 }
  await sleep(2200)
  assert.equal(phone.tab, 4)
  page.onDestroy()
})

await t('открытие приложения: сразу вкладка по занятию (🩸 — номер 5, шестая вкладка), общий «tasks» не запрашивается; нет связи — повтор через 15 секунд, список не меняется', async () => {
  globalThis.__SHARE.file = {}
  timerTab(5)
  phone.tab = -2
  phone.filters = { 5: [task('z', '🩸', 'кровь задача', [0, 0, 0])] }
  globalThis.__W.length = 0
  phone.got.length = 0
  page.build()
  await sleep(40)
  assert.deepEqual(phone.got.filter((p) => p.t === 'qtab').map((p) => p.n), [5])
  assert.deepEqual(texts(), ['кровь задача'])
  // долгое нажатие завершает задачу, список остаётся этой вкладки
  phone.got.length = 0
  buttons()[0].props.longpress_func()
  await sleep(120)
  assert.equal(phone.got.filter((p) => p.t === 'tdone')[0].tid, 'z')
  assert.equal(phone.tab, 5)
  page.onDestroy()
  // нет связи: вкладка не меняется, запрос повторяется не чаще раза в 15 секунд
  phone.online = false
  phone.got.length = 0
  timerTab(2)
  globalThis.__W.length = 0
  page.build()
  await sleep(2300)
  assert.equal(phone.got.filter((p) => p.t === 'qtab').length, 1)
  phone.online = true
  page.onDestroy()
})

await t('общее хранилище недоступно (чтение бросает ошибку): считается, что занятия нет — общий список', async () => {
  globalThis.__SHARE.throw = true
  phone.tab = -2
  phone.q = [task('a', '🏠', 'общая', [0, 0, 0])]
  globalThis.__W.length = 0
  phone.got.length = 0
  page.build()
  await sleep(40)
  assert.deepEqual(phone.got.filter((p) => p.t === 'qtab').map((p) => p.n), [-1])
  assert.deepEqual(texts(), ['общая'])
  page.onDestroy()
  globalThis.__SHARE.throw = false
})

await t('линии: все шесть (сверху, четыре между строками, снизу) на всю ширину списка, и с задачами, и у пустых строк', async () => {
  phone.tab = -1
  phone.q = [task('a', '🏠', 'раз', [0, 0, 0]), task('b', '🏠', 'два', [0, 0, 0]), task('c', '🏠', 'три', [0, 0, 0])]
  phone.filters = {}
  globalThis.__SHARE.typed = {}; globalThis.__SHARE.file = {}      // «Таймер» не писал: общий список
  globalThis.__W.length = 0
  page.build()
  await sleep(30)
  const divs = alive().filter((w) => w.type === 'FILL_RECT' && w.props.color === 0xffffff)
  assert.equal(divs.length, 6)
  assert.deepEqual(divs.map((d) => d.props.w), [380, 380, 380, 380, 380, 380])
  assert.equal(divs[0].props.y, lay.topDividerRect().y + DY)
  assert.ok(divs.slice(1, 5).every((d, i) => d.props.y === lay.dividerRect(i).y + DY))
  assert.equal(divs[5].props.y, lay.dividerRect(4).y + DY)
  page.onDestroy()
})

await t('ответ на более раннюю вкладку не перебивает последнюю (занятие сменилось быстро)', async () => {
  phone.tab = -1
  phone.q = [task('a', '🏠', 'общая', [0, 0, 0])]
  phone.filters = { 1: [task('x', '🏠', 'первый фильтр', [0, 0, 0])], 2: [task('y', '🏠', 'второй фильтр', [0, 0, 0])] }
  globalThis.__SHARE.typed = {}
  globalThis.__W.length = 0
  page.build()
  await sleep(30)
  const old = globalThis.__REQ
  const slow = []
  globalThis.__REQ = (p) => {
    if (p.t === 'qtab' && p.n === 1) { phone.tab = 1; return new Promise((res) => slow.push(() => res({ ok: true, reply: { t: 'tasks', q: phone.filters[1], n: 1 } }))) }
    return old(p)
  }
  timerTab(1)
  await sleep(2200)                                                  // номер 1: ответ задержан
  timerTab(2)
  await sleep(2200)                                                  // номер 2: ответ сразу
  slow.forEach((f) => f())                                           // запоздавший ответ на номер 1
  await sleep(40)
  assert.deepEqual(texts(), ['второй фильтр'])
  globalThis.__REQ = old
  page.onDestroy()
})

await t('эмодзи 💊 🐿️ 🎞️ 🧠: на вкладке слева и внутри текста рисуются картинками, текст без эмодзи не изменился', async () => {
  phone.tab = -1
  phone.filters = {}
  globalThis.__SHARE.typed = {}; globalThis.__SHARE.file = {}      // «Таймер» не писал: общий список
  phone.q = [
    task('a', '💊', 'выпить 💊 утром', [0, 0, 0]),
    task('b', '🐿️', 'белка 🐿️🎞️🧠', [0, 0, 0]),
    task('c', '🧠', 'обычный текст', [0, 0, 0]),
    task('d', '🏠', 'очень длинное 💊 название задачи на две строки', [0, 0, 0])
  ]
  globalThis.__W.length = 0
  page.build()
  await sleep(30)
  const imgs = alive().filter((w) => w.type === 'IMG').map((w) => w.props.src)
  assert.ok(imgs.includes('e13.png') && imgs.includes('e14.png') && imgs.includes('e15.png') && imgs.includes('e0.png'))   // вкладки 💊 🐿️ 🧠 🏠
  const inl = alive().filter((w) => w.type === 'IMG' && /^i\d+\.png$/.test(w.props.src))
  assert.deepEqual(inl.map((w) => w.props.src), ['i13.png', 'i14.png', 'i10.png', 'i15.png', 'i13.png'])   // в тексте: 💊 / 🐿️ 🎞️ 🧠 / 💊 в длинной строке
  assert.ok(inl.every((w) => w.props.w === 36 && w.props.h === 36))
  // задача a: «выпить», 💊, «утром» стоят подряд слева направо на одной высоте и не налезают друг на друга
  const r0 = lay.rowRect(0)
  const inRow0 = alive().filter((w) => (w.type === 'TEXT' || w.type === 'IMG') && w.props.y - DY >= r0.y - 1 && w.props.y - DY < r0.y + r0.h && w.props.x - DX > 60)
  inRow0.sort((p, q) => p.props.x - q.props.x)
  assert.deepEqual(inRow0.map((w) => w.props.text || w.props.src), ['выпить', 'i13.png', 'утром'])
  for (let k = 0; k + 1 < inRow0.length; k++) {
    const a = inRow0[k], b = inRow0[k + 1]
    const aw = a.type === 'TEXT' ? 17 * a.props.text.length : 38   // заглушка: 17 px на знак (шрифт 34); эмодзи 38
    assert.ok(a.props.x + aw <= b.props.x + 8 + (a.type === 'IMG' ? 2 : 0), 'куски не налезают')
  }
  const pic = inRow0[1]
  assert.ok(Math.abs(pic.props.y - DY + 18 - (r0.y + r0.h / 2)) <= 1)   // картинка по центру строки по вертикали (с точностью до округления)
  // строка без эмодзи — один обычный виджет на всю ширину, как раньше
  const plain = alive().filter((w) => w.type === 'TEXT').find((w) => w.props.text === 'обычный текст')
  assert.equal(plain.props.w, lay.textWidth())
  // длинная строка с эмодзи переносится на две строки, и всё остаётся в пределах ширины текста
  const r3 = lay.rowRect(3)
  const row3 = alive().filter((w) => (w.type === 'TEXT' || w.type === 'IMG') && w.props.y - DY >= r3.y - 1 && w.props.y - DY < r3.y + r3.h && w.props.x - DX > 60)
  assert.equal(new Set(row3.map((w) => w.props.y - (w.type === 'IMG' ? Math.round((41 - 36) / 2) : 0))).size, 2)   // две строки
  assert.equal(row3.filter((w) => w.type === 'IMG').length, 1)
  assert.ok(row3.every((w) => w.props.x - DX + (w.type === 'IMG' ? 36 : 17 * w.props.text.length) <= lay.textX() + lay.textWidth() + 1))
  page.onDestroy()
})

console.log('\nвсего: ' + n)
process.exit(0)
