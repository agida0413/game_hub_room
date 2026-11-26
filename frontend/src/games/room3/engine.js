// 「단톡방 약속 잡기」 정식판 엔진 — 주제(theme)마다 글자 칩(a) + 사진 카드(b) 두 축. 화면과 떼어 놓은 순수 함수.
//   네 친구는 방마다 숨은 조건을 갖는다. 제안 하나(칩 + 카드)를 보내면 네 명이 좋아 · 글쎄 · 안 돼 와 한 줄로 답한다.
//   좋은지 나쁜지는 늘 엔진이 정한다. 나중에 AI 가 쓰는 자리(parseProposal · composeReplies)는 말만 바꾸고 판정을 못 바꾼다.
import { THEMES, THEME_BY_ID } from './themes.js'
import { ROOMS } from './rooms.js'
import { SITE_ORIGIN } from '../../platform/site.js'

export { THEMES, THEME_BY_ID, ROOMS }
export const MAX_TRIES = 5
export const STATE_LABEL = { yes: '좋아', meh: '글쎄', no: '안 돼' }
const RANK = { yes: 0, meh: 1, no: 2 }

// 인물 넷 — 지어낸 이름, 말투가 확실히 다르다
//   가온: 반말 · ㅋㅋ · 짧게 / 다솜: 존댓말 · 마침표 / 라온: 말줄임표 · ㅠㅠ(소심) / 새봄: 느낌표 · 물결(활발)
//   yes 의 {a} 는 칩 이름 · {b} 는 카드 이름 · {go} 는 주제의 끝말(가자 · 사자 · 보자 · 하자)
export const PEOPLE = [
  { id: 'ga', name: '가온', style: '반말 · ㅋㅋ', yes: ['{a} 콜ㅋㅋ', '{b} {go}ㅋㅋ', '오 {b}ㅋㅋ 땡큐'] },
  { id: 'da', name: '다솜', style: '존댓말 · 마침표', yes: ['{a} 좋아요.', '{b} 좋습니다.', '{b} 괜찮아요.'] },
  { id: 'ra', name: '라온', style: '말줄임표 · ㅠㅠ', yes: ['좋아... {b} ㅎㅎ', '나도 괜찮아...', '{a}... 가능해 ㅎㅎ'] },
  { id: 'sa', name: '새봄', style: '느낌표 · 물결', yes: ['완전 좋아~!!', '{b} 최고~!! {go}!!', '{a} 오케이~!!'] },
]
export const PERSON_IDS = PEOPLE.map((p) => p.id)

export const roomById = (id) => ROOMS.find((r) => r.id === id) || null
export const themeOf = (room) => THEME_BY_ID[room.theme]
export const chipName = (theme, id) => theme.chips.find((c) => c.id === id)?.full || ''
export const cardName = (theme, id) => theme.cards.find((c) => c.id === id)?.name || ''

// ---- 판정 (엔진만 정한다) ----
const hit = (c, p) => (c.k === 'a' ? c.ids.includes(p.a) : c.ids.includes(p.b))

// 한 사람의 판정: 해당하는 조건 중 가장 나쁜 것 (같으면 앞에 쓴 것). 없으면 좋아.
export function judge(room, who, p) {
  let best = null
  for (const c of room.people[who] || []) {
    if (!hit(c, p)) continue
    if (!best || RANK[c.s] > RANK[best.s]) best = c
  }
  return best ? { state: best.s, cond: best } : { state: 'yes', cond: null }
}

// 조건의 이유 한 줄 — 여러 카드에 걸린 조건은 카드마다 자기 이유(t 가 { 카드 id: 글 })
export const reasonOf = (cond, p) => (typeof cond.t === 'string' ? cond.t : cond.t[p.b])
export const reasonTexts = (cond) => (typeof cond.t === 'string' ? [cond.t] : Object.values(cond.t))

export const isSolution = (room, p) => PERSON_IDS.every((w) => judge(room, w, p).state === 'yes')

export function solutions(room) {
  const t = themeOf(room)
  const out = []
  for (const c of t.chips) for (const d of t.cards) if (isSolution(room, { a: c.id, b: d.id })) out.push({ a: c.id, b: d.id })
  return out
}

// ---- 날짜 씨앗 · 오늘의 방 ----
//   24일이 한 바퀴: 8일 쉬움 → 8일 보통 → 8일 어려움. 각 8일 안에서 주제 순서만 날짜 씨앗으로 섞는다 (이웃한 날 같은 주제 없음).
export const CODE_RE = /^\d{8}$/
export function todayCode(d = new Date()) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
}
export const dayNumber = (code) => Math.floor(Date.UTC(+code.slice(0, 4), +code.slice(4, 6) - 1, +code.slice(6, 8)) / 86400000)

function rng(seed) {
  let s = (seed ^ 0x9e3779b9) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function shuffled(n, seed) {
  const r = rng(seed)
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const NT = THEMES.length
// 블록 g(= 한 바퀴 x 3단계 중 하나)의 주제 순서 — 첫 주제는 앞 블록의 마지막 주제와 다르게
function blockOrder(g) {
  const p = shuffled(NT, g * 7919 + 13)
  if (g > 0) {
    const prevLast = shuffled(NT, (g - 1) * 7919 + 13)[NT - 1]
    if (p[0] === prevLast) [p[0], p[1]] = [p[1], p[0]]
  }
  return p
}
export function roomFor(code) {
  const n = dayNumber(code)
  const per = NT * 3
  const cycle = Math.floor(n / per)
  const inCycle = ((n % per) + per) % per
  const round = Math.floor(inCycle / NT)
  const theme = THEMES[blockOrder(cycle * 3 + round)[inCycle % NT]]
  return ROOMS.find((r) => r.theme === theme.id && r.level === round)
}
// 처음 하는 사람 — 오늘 주제의 쉬운 방부터
export const easyOf = (room) => ROOMS.find((r) => r.theme === room.theme && r.level === 0)

// 다른 방 하나 더 — 안 해 본 방 우선, 같은 주제는 뒤로, 쉬운 방부터. 모두 해 봤으면 가장 오래된 기록의 방.
export function nextRoom(playedIds, currentId, code) {
  const cur = roomById(currentId)
  const played = new Set(playedIds)
  const spin = dayNumber(code || todayCode())
  const pool = ROOMS.filter((r) => r.id !== currentId && !played.has(r.id))
  const list = pool.length ? pool : ROOMS.filter((r) => r.id !== currentId)
  const score = (r) => r.level * 100 + (cur && r.theme === cur.theme ? 50 : 0) + ((THEMES.findIndex((t) => t.id === r.theme) + spin) % NT)
  return [...list].sort((x, y) => score(x) - score(y))[0]
}

// ---- 말 만들기 (미리 쓴 말투 묶음) ----
const fill = (t, theme, p) => t
  .replace('{a}', chipName(theme, p.a))
  .replace(/\{b\}/g, cardName(theme, p.b))
  .replace('{go}', theme.go)

// 제안 하나에 네 명이 답한다. 나쁜 답의 한 줄에는 해당 조건의 이유 조각만 있다.
export function answer(room, p) {
  const theme = themeOf(room)
  const bi = theme.cards.findIndex((c) => c.id === p.b)
  return PEOPLE.map((person) => {
    const j = judge(room, person.id, p)
    const text = j.cond ? reasonOf(j.cond, p) : fill(person.yes[(p.a + bi) % person.yes.length], theme, p)
    return { who: person.id, state: j.state, text, cause: j.cond ? { k: j.cond.k, ids: j.cond.ids } : null }
  })
}

// ---- AI 가 끼는 자리 (지금은 mock) ----
//   parseProposal: 자유 입력 -> 제안 { a, b } (못 알아들으면 null). 주제의 칩 · 카드 이름이 글에 들어 있어야 한다.
//   composeReplies: writer(답, 제안) 가 말투대로 글만 바꾼다. state · cause 는 늘 엔진 값을 지킨다.
export function parseProposal(room, text) {
  const t = String(text || '')
  const theme = themeOf(room)
  const chip = theme.chips.find((c) => t.includes(c.full)) || theme.chips.find((c) => t.includes(c.short))
  const card = theme.cards.find((c) => t.includes(c.name))
  return chip && card ? { a: chip.id, b: card.id } : null
}
export function composeReplies(room, p, writer) {
  const base = answer(room, p)
  if (typeof writer !== 'function') return base
  return base.map((r) => {
    let t = null
    try { t = writer(r, p) } catch { t = null }
    return typeof t === 'string' && t.trim() && t.trim().length <= 40 ? { ...r, text: t.trim() } : r
  })
}

// ---- 배운 것: 답에서 나온 나쁜 칩 · 카드 (카드를 흐리게) ----
export function learned(history) {
  const chips = new Set()
  const cards = new Set()
  for (const h of history) for (const r of h.replies) {
    if (r.cause) r.cause.ids.forEach((i) => (r.cause.k === 'a' ? chips : cards).add(i))
  }
  return { chips, cards }
}

// ---- 별 · 공유 ----
export function starsFor(tries) {
  if (tries <= 0 || tries > MAX_TRIES) return 0
  return tries <= 2 ? 3 : tries === 3 ? 2 : 1
}
// 공유 블록 — 한글 한 글자씩: 굿(좋아) 흠(글쎄) 땡(안 돼). 한 줄 = 한 번 보낸 제안의 가온 · 다솜 · 라온 · 새봄. 정답은 숨긴다.
export const BLOCK = { yes: '굿', meh: '흠', no: '땡' }
export const SHARE_URL = `${SITE_ORIGIN}/g/room?src=share`   // 게임별 공유 미리보기 (서버 share_games.py)
export function shareText(room, history, won) {
  const rows = history.map((h) => h.replies.map((r) => BLOCK[r.state]).join('')).join('\n')
  const name = themeOf(room).title
  const head = won ? `오늘 '${name}' ${history.length}번 만에 성사` : `오늘 '${name}' 약속을 못 잡았어요`
  return `다들 언제 돼? — ${head}\n${rows}\n${SHARE_URL}`
}

// ---- 검증기: 정답 하나 이상 · 시작 제안은 실패 · 길 잃지 않는 풀이의 가장 나쁜 제안 수가 2~4 (보통 · 어려움은 2~5) ----
//   풀이 규칙: 답에서 나온 나쁜 칩 · 카드를 빼고 남은 것 중 아무 제안이나 낸다 (가장 나쁜 경우를 센다).
export function worstTurns(room) {
  const theme = themeOf(room)
  const cardIdx = (id) => theme.cards.findIndex((c) => c.id === id)
  const memo = new Map()
  const after = (p, ed, em) => {
    for (const r of answer(room, p)) {
      if (!r.cause) continue
      if (r.cause.k === 'a') r.cause.ids.forEach((d) => { ed |= 1 << d })
      else r.cause.ids.forEach((m) => { em |= 1 << cardIdx(m) })
    }
    return [ed, em]
  }
  const turns = (p, ed, em) => {
    if (isSolution(room, p)) return 1
    const [x, y] = after(p, ed, em)
    return 1 + f(x, y)
  }
  const f = (ed, em) => {
    const k = ed * 256 + em
    if (memo.has(k)) return memo.get(k)
    let w = 0
    for (const c of theme.chips) {
      if ((ed >> c.id) & 1) continue
      theme.cards.forEach((d, i) => { if (!((em >> i) & 1)) w = Math.max(w, turns({ a: c.id, b: d.id }, ed, em)) })
    }
    memo.set(k, w)
    return w
  }
  return turns({ a: room.start.a, b: room.start.b }, 0, 0)
}

// 난이도 기준 — 쉬움: 정답 6~10개 · 최악 제안 수 2~4 / 보통: 정답 2~3개 · 2~5 / 어려움: 정답 딱 1개 (정답이 하나뿐) · 2~5
export function validateRoom(room) {
  const errs = []
  const theme = themeOf(room)
  if (!theme) return { ok: false, errs: ['주제 없음'], solutions: 0, worst: 0 }
  const sol = solutions(room)
  if (sol.length < 1) errs.push('정답 조합이 없음')
  if (isSolution(room, room.start)) errs.push('시작 제안이 정답')
  const worst = worstTurns(room)
  const worstCap = room.level === 0 ? 4 : MAX_TRIES   // 쉬움은 한 번 여유 · 보통 · 어려움은 길을 잃지 않아도 다섯 번째에 끝날 수 있다
  if (worst < 2 || worst > worstCap) errs.push(`최소 제안 수 ${worst} (2~${worstCap} 아님)`)
  if (room.level === 0 && (sol.length < 6 || sol.length > 10)) errs.push('쉬움은 정답 6~10개')
  if (room.level === 1 && (sol.length < 2 || sol.length > 3)) errs.push('보통은 정답 2~3개')
  if (room.level === 2 && sol.length !== 1) errs.push('어려움은 정답 딱 1개')
  const chipIds = new Set(theme.chips.map((c) => c.id))
  const cardIds = new Set(theme.cards.map((c) => c.id))
  for (const id of PERSON_IDS) {
    const cs = room.people[id] || []
    if (!cs.length) errs.push(`${id} 조건 없음`)
    for (const c of cs) {
      if (!reasonTexts(c).length || reasonTexts(c).some((x) => !x || x.length > 30)) errs.push(`${id} 한 줄 길이`)
      if (typeof c.t !== 'string' && (c.k !== 'b' || c.ids.length !== Object.keys(c.t).length || !c.ids.every((i) => i in c.t))) errs.push(`${id} 카드별 이유가 카드와 안 맞음`)
      if (typeof c.t === 'string' && c.k === 'b' && c.ids.length > 1) errs.push(`${id} 여러 카드는 카드별 이유`)
      if (c.k === 'a' ? !c.ids.every((i) => chipIds.has(i)) : !c.ids.every((i) => cardIds.has(i))) errs.push(`${id} 없는 칩 · 카드`)
      if (c.ids.length >= (c.k === 'a' ? theme.chips.length : theme.cards.length)) errs.push(`${id} 조건이 전부`)
    }
  }
  return { ok: errs.length === 0, errs, solutions: sol.length, worst }
}

// ---- 난이도 측정 (봇) ----
//   무작위 봇: 배운 것 없이 안 해 본 제안을 MAX_TRIES 번 뽑는다. 닫힌 식으로 정확히 구한다 (정답 수와 전체 조합 수만 쓴다).
export function randomBotRate(room) {
  const t = themeOf(room)
  const n = t.chips.length * t.cards.length
  const miss = n - solutions(room).length
  let q = 1
  for (let i = 0; i < MAX_TRIES; i++) q *= Math.max(0, miss - i) / (n - i)
  return 1 - q
}
// 사람 흉내 봇: 첫 제안은 시작 제안, 이후 70% 는 배운 것(나쁜 칩 · 카드 제외)을 따르고 30% 는 아무거나. 씨앗이 같으면 결과가 같다.
export function humanBot(room, runs = 2000, seed = 20261124) {
  let s = seed >>> 0
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
  const t = themeOf(room)
  const all = []
  for (const c of t.chips) for (const d of t.cards) all.push({ a: c.id, b: d.id })
  let won = 0
  let sum = 0
  for (let i = 0; i < runs; i++) {
    const hist = []
    const tried = new Set()
    for (let k = 1; k <= MAX_TRIES; k++) {
      let p = room.start
      if (k > 1) {
        const l = learned(hist)
        let pool = all.filter((x) => !tried.has(`${x.a}|${x.b}`))
        const good = pool.filter((x) => !l.chips.has(x.a) && !l.cards.has(x.b))
        if (rnd() < 0.7 && good.length) pool = good
        p = pool[Math.floor(rnd() * pool.length)]
      }
      tried.add(`${p.a}|${p.b}`)
      hist.push({ replies: answer(room, p) })
      if (isSolution(room, p)) { won++; sum += k; break }
    }
  }
  return { rate: won / runs, tries: won ? sum / won : 0 }
}
// 목표 범위 (쉬움 · 보통 · 어려움): 무작위 봇 성공률 · 사람 흉내 봇 성공률 · 평균 제안 수
export const DIFFICULTY_BANDS = [
  { random: [0.6, 0.85], human: [0.95, 1], tries: [2.5, 3.2] },
  { random: [0.2, 0.45], human: [0.84, 0.95], tries: [3.2, 3.7] },
  { random: [0.08, 0.22], human: [0.70, 0.84], tries: [3.4, 4.1] },
]
// 목표 밖으로 둔 방 — 없음 (11/24 난이도 1.5배 때 mv3 도 검증기 상한을 보통 · 어려움 5 로 넓혀 범위 안으로 들어왔다)
export const DIFFICULTY_EXCEPTIONS = {}

// ---- 판별 결과 지표 (개인정보 없음) ----
//   방 하나가 끝날 때마다 기존 A/B 이해 지표 길(gameEvent 'ab')로 'ab7_<방 id>_w<제안 수>' 또는 'ab7_<방 id>_lose' 를 센다.
//   운영 데이터가 쌓이면 방별 성공률 · 평균 제안 수를 이 숫자로 구해 위 DIFFICULTY_BANDS 와 견주어 조정한다.
export const resultLabel = (roomId, tries, ok) => `ab7_${roomId}_${ok && tries >= 1 && tries <= MAX_TRIES ? `w${tries}` : 'lose'}`
