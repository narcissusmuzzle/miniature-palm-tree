import assert from 'node:assert'
import * as lay from '../shared/layout.js'

let n = 0
function t(name, f) { f(); n++; console.log('ok  ' + name) }

t('список: x = 26…406, y = 38…474 (436 px), пять равных частей', () => {
  assert.equal(lay.CARD_X, 26); assert.equal(lay.CARD_W, 380)
  assert.equal(lay.LIST_TOP, 38); assert.equal(lay.LIST_BOTTOM, 474); assert.equal(lay.LIST_H, 436)
  assert.equal(lay.ROWS, 5)
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(lay.rowTop), [38, 125, 212, 300, 387, 474])
  for (let i = 0; i < 5; i++) {
    const d = lay.rowTop(i + 1) - lay.rowTop(i)
    assert.ok(d === 87 || d === 88, 'части равны с точностью до пикселя округления')
  }
})

t('строки: высота = часть минус просвет 4, всегда 83 или 84, просвет между строками ровно 4', () => {
  const rows = [0, 1, 2, 3, 4].map(lay.rowRect)
  assert.deepEqual(rows.map((r) => r.h), [83, 83, 84, 83, 83])
  assert.ok(rows.every((r) => r.x === 26 && r.w === 380))
  for (let i = 0; i < 4; i++) assert.equal(rows[i + 1].y - (rows[i].y + rows[i].h), lay.GAP)
  assert.equal(rows[0].y, 38)
  assert.equal(rows[4].y + rows[4].h + lay.GAP, 474)
})

t('цветных полосок нет', () => {
  assert.equal(lay.STRIP_LEN, undefined); assert.equal(lay.SEG_LEN, undefined)
  assert.equal(lay.segRect, undefined); assert.equal(lay.stripBtnRect, undefined); assert.equal(lay.segColor, undefined)
})

t('шрифт 34 (было 28, +20%), строка текста 41 (было 34), две строки помещаются в строку задачи', () => {
  assert.equal(lay.TEXT_SIZE, 34); assert.equal(lay.LINE_PITCH, 41)
  assert.equal(lay.INL_SIZE, 36)
  for (let i = 0; i < 5; i++) assert.ok(2 * lay.LINE_PITCH <= lay.rowRect(i).h)
})

t('эмодзи: без отступа слева (x = 26), по центру строки по вертикали; текст до правого края списка, отступ справа 2 px', () => {
  assert.equal(lay.EMO_PAD, 0)
  for (let i = 0; i < 5; i++) {
    const e = lay.emojiRect(i), r = lay.rowRect(i)
    assert.equal(e.x, 26); assert.equal(e.w, 38)
    assert.ok(Math.abs((e.y + e.h / 2) - (r.y + r.h / 2)) <= 0.5)
  }
  assert.equal(lay.textX(), 72)
  assert.equal(lay.textWidth(), 334)                         // виджет текста — до правого края списка (406)
  assert.equal(lay.textX() + lay.textWidth(), 406)
  assert.equal(lay.TEXT_PAD_R, 2)
  assert.equal(lay.fitWidth(), 332)                          // текст переносится по ширине 332: от него до края списка (экрана) минимум 2 px
  assert.equal(lay.textX() + lay.fitWidth() + lay.TEXT_PAD_R, 406)
})

t('текст: одна строка по центру строки по вертикали, две строки занимают её почти целиком', () => {
  for (let i = 0; i < 5; i++) {
    const r = lay.rowRect(i)
    const one = lay.lineRect(i, 0, 1)
    assert.ok(Math.abs((one.y + one.h / 2) - (r.y + r.h / 2)) <= 0.5)
    const a = lay.lineRect(i, 0, 2), b = lay.lineRect(i, 1, 2)
    assert.equal(b.y - a.y, lay.LINE_PITCH)
    assert.ok(a.y >= r.y && b.y + b.h <= r.y + r.h)
    assert.ok(Math.abs((a.y - r.y) - (r.y + r.h - (b.y + b.h))) <= 1, 'сверху и снизу поровну')
  }
})

t('белая линия: 2 px по центру просвета между строками, на всю ширину списка (26…406)', () => {
  for (let i = 0; i < 4; i++) {
    const d = lay.dividerRect(i), r = lay.rowRect(i), nx = lay.rowRect(i + 1)
    assert.equal(d.h, 2)
    assert.equal(d.y - (r.y + r.h), 1); assert.equal(nx.y - (d.y + d.h), 1)
    assert.equal(d.x, 26); assert.equal(d.x + d.w, 406)
  }
  // над верхней строкой: те же 2 px и 1 px чёрного до строки; под нижней — 1 px после строки, внутри списка
  const tp = lay.topDividerRect(), r0 = lay.rowRect(0)
  assert.equal(tp.h, 2); assert.equal(r0.y - (tp.y + tp.h), 1); assert.equal(tp.x, 26); assert.equal(tp.x + tp.w, 406)
  const bt = lay.dividerRect(lay.ROWS - 1), r4 = lay.rowRect(4)
  assert.equal(bt.y - (r4.y + r4.h), 1); assert.ok(bt.y + bt.h <= lay.LIST_BOTTOM)
  assert.equal(lay.DIV_COLOR, 0xffffff)
})

t('кнопка строки: на всю ширину и высоту строки', () => {
  for (let i = 0; i < 5; i++) {
    const m = lay.mainBtnRect(i), r = lay.rowRect(i)
    assert.equal(m.x, 26); assert.equal(m.x + m.w, 406)
    assert.equal(m.y, r.y); assert.equal(m.h, r.h)
  }
})

console.log('\nвсего: ' + n)
