// 「다들 언제 돼?」 엉뚱한 답 전수 검사 — 모든 주제 x 모든 방 x 모든 제안 x 네 명의 답이 제안과 뜻이 맞는다
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ROOMS, THEMES } from '../src/games/room3/engine.js'
import { TAG_WORDS, auditTexts } from '../src/games/room3/lint.js'

test('전수 검사: 모든 방 x 모든 제안 x 네 명 — 걸린 것 0', () => {
  const { bad, lines } = auditTexts(ROOMS)
  const expected = ROOMS.reduce((n, r) => { const t = THEMES.find((x) => x.id === r.theme); return n + t.chips.length * t.cards.length * 4 }, 0)
  assert.equal(lines, expected)
  assert.ok(lines > 3000)
  assert.equal(bad.length, 0, bad.slice(0, 10).map((b) => `${b.room}/${b.who}/${b.rule}: ${b.text}`).join('\n'))
})

test('검사기는 엉뚱한 답을 실제로 잡는다 (고기 제안에 키우는 이유 · 다른 카드 이름 · 카드 하나에 이유 하나)', () => {
  const room = JSON.parse(JSON.stringify(ROOMS.find((r) => r.id === 'dn1')))
  room.people.sa = [{ k: 'b', ids: ['noodle', 'meat'], s: 'meh', t: '오래 키울 수 있는 게 좋아~!' }]
  let r = auditTexts([room]).bad.map((b) => b.rule)
  assert.ok(r.includes('multi') && r.includes('kw'))
  room.people.sa = [{ k: 'b', ids: ['meat'], s: 'meh', t: '피자는 질려서 싫어~!' }]
  r = auditTexts([room]).bad.map((b) => b.rule)
  assert.ok(r.includes('other'))
  room.people.sa = [{ k: 'a', ids: [0], s: 'meh', t: '고기 먹는 날은 싫어~!' }]
  assert.ok(auditTexts([room]).bad.some((b) => b.rule === 'cardinchip'))
  room.people.sa = [{ k: 'a', ids: [6], s: 'meh', t: '금요일은 쉬고 싶어~!' }]
  assert.ok(auditTexts([room]).bad.some((b) => b.rule === 'chipword'))
})

test('여러 카드에 걸린 조건은 카드마다 자기 이유를 가진다', () => {
  for (const r of ROOMS) {
    for (const list of Object.values(r.people)) {
      for (const c of list) {
        if (c.k === 'b' && c.ids.length > 1) {
          assert.equal(typeof c.t, 'object', r.id)
          assert.deepEqual(Object.keys(c.t).sort(), [...c.ids].sort(), r.id)
        }
      }
    }
  }
})

// ---- 난이도 (봇으로 잰 숫자를 시험으로 고정) ----
import { DIFFICULTY_BANDS, DIFFICULTY_EXCEPTIONS, MAX_TRIES, humanBot, randomBotRate, resultLabel, solutions, validateRoom, worstTurns } from '../src/games/room3/engine.js'
const isAbLabel = (s) => /^ab[0-9]{1,2}_[a-z0-9]{1,12}_[a-z0-9]{1,12}$/.test(s)   // analytics.js · 서버 common.py 와 같은 모양

test('난이도: 방마다 무작위 봇 · 사람 흉내 봇 · 평균 제안 수가 단계별 목표 범위 안', () => {
  for (const r of ROOMS) {
    const band = { ...DIFFICULTY_BANDS[r.level], ...DIFFICULTY_EXCEPTIONS[r.id] }
    const rnd = randomBotRate(r)
    const h = humanBot(r, 2000)
    assert.ok(rnd >= band.random[0] && rnd <= band.random[1], `${r.id} 무작위 ${rnd.toFixed(2)}`)
    assert.ok(h.rate >= band.human[0] && h.rate <= band.human[1], `${r.id} 사람 흉내 ${h.rate.toFixed(3)}`)
    assert.ok(h.tries >= band.tries[0] && h.tries <= band.tries[1], `${r.id} 평균 ${h.tries.toFixed(2)}`)
    assert.ok(validateRoom(r).ok, r.id)
  }
})

// 11/24 난이도 약 1.5배: 보통 · 어려움 방의 사람 흉내 봇 실패율이 예전 값(아래, 2,000판)의 평균 1.4배 이상 · 쉬운 방(첫 방)은 그대로
const BASE_HUMAN = {
  dn1: 0.974, tr1: 0.972, gf1: 0.974, mv1: 0.965, sp1: 0.971, hs1: 0.976, al1: 0.957, pt1: 0.976,
  dn2: 0.943, tr2: 0.921, gf2: 0.949, mv2: 0.918, sp2: 0.918, hs2: 0.921, al2: 0.929, pt2: 0.921,
  dn3: 0.849, tr3: 0.837, gf3: 0.836, mv3: 0.916, sp3: 0.816, hs3: 0.835, al3: 0.837, pt3: 0.817,
}
test('난이도 1.5배: 쉬운 방은 그대로 · 보통 · 어려움 방 실패율 평균 1.4배 이상 · 방마다 1.15배 이상 · 정답은 늘 하나(어려움)', () => {
  const sum = { 0: [0, 0], 1: [0, 0], 2: [0, 0] }
  for (const r of ROOMS) {
    const now = 1 - humanBot(r, 2000).rate
    const base = 1 - BASE_HUMAN[r.id]
    if (r.level === 0) { assert.ok(Math.abs(now - base) < 0.004, `${r.id} 쉬운 방이 바뀜`); continue }
    assert.ok(now >= base * 1.15, `${r.id} ${now.toFixed(3)} vs ${base.toFixed(3)}`)
    sum[r.level][0] += now
    sum[r.level][1] += base
    if (r.level === 2) assert.equal(solutions(r).length, 1, r.id)
  }
  assert.ok(sum[1][0] / sum[1][1] >= 1.4, `보통 ${(sum[1][0] / sum[1][1]).toFixed(2)}`)
  assert.ok(sum[2][0] / sum[2][1] >= 1.4, `어려움 ${(sum[2][0] / sum[2][1]).toFixed(2)}`)
})

test('검증기: 최악 제안 수 상한 — 쉬움 4 · 보통 · 어려움 5 (길을 잃지 않아도 다섯 번째에 끝날 수 있다)', () => {
  for (const r of ROOMS) {
    const w = worstTurns(r)
    assert.ok(w >= 2 && w <= (r.level === 0 ? 4 : MAX_TRIES), `${r.id} ${w}`)
  }
  const easy = ROOMS.find((r) => r.level === 0)
  assert.ok(validateRoom(easy).ok)
  assert.ok(ROOMS.some((r) => r.level === 2 && worstTurns(r) === 5))
})

test('난이도: 쉬움 > 보통 > 어려움 (무작위 봇 평균 성공률이 단계마다 내려간다)', () => {
  const avg = (lv) => { const rs = ROOMS.filter((r) => r.level === lv); return rs.reduce((n, r) => n + randomBotRate(r), 0) / rs.length }
  assert.ok(avg(0) > avg(1) + 0.2 && avg(1) > avg(2) + 0.1)
  for (const r of ROOMS) assert.equal(solutions(r).length >= 1, true)
})

test('결과 지표: 방 id · 제안 수만 담은 이름 — 서버가 받는 A/B 이름 모양', () => {
  for (const r of ROOMS) {
    for (let t = 1; t <= MAX_TRIES; t++) assert.ok(isAbLabel(resultLabel(r.id, t, true)), resultLabel(r.id, t, true))
    assert.ok(isAbLabel(resultLabel(r.id, 0, false)))
  }
  assert.equal(resultLabel('dn1', 3, true), 'ab7_dn1_w3')
  assert.equal(resultLabel('dn1', 5, false), 'ab7_dn1_lose')
})

// ---- 뜻 태그: 낱말 -> 태그 표(lint.js)와 카드의 tags(themes.js)가 서로 맞는다 ----
test('뜻 태그: 카드가 단 태그는 모두 낱말 표에 있고, 낱말 표의 태그는 어느 카드엔가 달려 있다', () => {
  const words = new Set(TAG_WORDS.map(([, tag]) => tag))
  const used = new Set()
  for (const t of THEMES) for (const c of t.cards) for (const g of c.tags || []) { assert.ok(words.has(g), `${t.id}/${c.id} 모르는 태그 ${g}`); used.add(g) }
  for (const g of words) assert.ok(used.has(g), `쓰는 카드 없는 태그 ${g}`)
})

test('뜻 태그: 이유의 낱말과 다른 태그를 가진 카드에서는 검사기가 잡는다 (카드에 태그를 달면 통과)', () => {
  const room = JSON.parse(JSON.stringify(ROOMS.find((r) => r.id === 'dn1')))
  room.people.sa = [{ k: 'b', ids: ['meat'], s: 'meh', t: '물살이 세서 싫어~!' }]
  assert.ok(auditTexts([room]).bad.some((b) => b.rule === 'kw'))
  const th = THEMES.find((t) => t.id === 'dinner')
  th.cards.find((c) => c.id === 'meat').tags = ['current']
  try { assert.ok(!auditTexts([room]).bad.some((b) => b.rule === 'kw')) } finally { delete th.cards.find((c) => c.id === 'meat').tags }
})

// ---- 360px 기준: 글자 14px 이상 · 누르는 곳 44px 이상 (CSS 에 적힌 값을 읽어 확인) ----
import { readFileSync } from 'node:fs'
test('360px 기준: game.css 의 글자는 모두 14px 이상, 누르는 곳은 모두 44px 이상', () => {
  const css = readFileSync(new URL('../src/games/room3/game.css', import.meta.url), 'utf8')
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }))
  for (const { sel, body } of rules) {
    for (const m of body.matchAll(/(?:^|;)font-size:(\d+(?:\.\d+)?)px/g)) assert.ok(+m[1] >= 14, `${sel} 글자 ${m[1]}px`)
  }
  // 누르는 곳: 선택자 -> 그 선택자를 말하는 규칙들의 min-height / height 중 가장 큰 값
  const tap = ['.ym-btn', '.ym-btn.sm', '.ym-mus', '.ym-day', '.ym-send', '.ym-rr', '.ym-tc', '.ym-cv>.ym-hub']
  for (const t of tap) {
    let best = 0
    for (const { sel, body } of rules) {
      if (!sel.split(',').map((s) => s.trim()).includes(t)) continue
      for (const m of body.matchAll(/(?:^|;)(?:min-)?height:(\d+)px/g)) best = Math.max(best, +m[1])
    }
    assert.ok(best >= 44, `${t} 높이 ${best}px`)
  }
  for (const t of ['.ym-mus', '.ym-cv>.ym-hub']) {
    const w = rules.filter((r) => r.sel === t).flatMap((r) => [...r.body.matchAll(/(?:^|;)width:(\d+)px/g)].map((m) => +m[1]))
    assert.ok(w.length && Math.max(...w) >= 44, `${t} 너비`)
  }
})
