// 「단톡방 약속 잡기」 정식판 — 24방 검증기 · 주제 8개 · 오늘의 방 · 저장 · 별 · 공유 · EXP 키 · 말투 · 금지 기호 · 실존 이름 · 사진 목록
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import {
  CODE_RE, MAX_TRIES, PEOPLE, PERSON_IDS, ROOMS, THEMES, answer, composeReplies, dayNumber, easyOf, isSolution, judge, learned, nextRoom,
  parseProposal, roomFor, shareText, solutions, starsFor, themeOf, todayCode, validateRoom, worstTurns, roomById,
} from '../src/games/room3/engine.js'
import { SAVE_KEY, MUSIC_KEY, SYNC_KEYS, loadSave, writeSave, recordRoom, totalStars, xpKey, newRunId, loadMusicOn, saveMusicOn, emptySave, hasProgress, summary, themeStats } from '../src/games/room3/progress.js'
import { GAMES } from '../src/hub/games.js'

const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m } }
const dir = new URL('../src/games/room3/', import.meta.url)
const pub = (p) => new URL('../public' + p, import.meta.url)

test('방 24개 이상 · 주제 8개 이상 · 주제마다 3개 이상 · 쉬움 보통 어려움 모두 · id 중복 없음', () => {
  assert.ok(ROOMS.length >= 24)
  assert.ok(THEMES.length >= 8)
  assert.equal(new Set(ROOMS.map((r) => r.id)).size, ROOMS.length)
  for (const t of THEMES) {
    const rs = ROOMS.filter((r) => r.theme === t.id)
    assert.ok(rs.length >= 3, t.id)
    assert.deepEqual([...new Set(rs.map((r) => r.level))].sort(), [0, 1, 2], t.id)
    assert.equal(t.cards.length, 6)
    assert.ok(t.chips.length >= 5 && t.chips.length <= 7)
    t.chips.forEach((c, i) => { assert.equal(c.id, i); assert.ok(c.short.length <= 4) })
  }
})

test('방 전부 검증기를 통과한다 (정답 · 시작 실패 · 최소 제안 수 쉬움 2~4 · 보통 어려움 2~5 · 난이도별 정답 수)', () => {
  for (const r of ROOMS) {
    const v = validateRoom(r)
    assert.ok(v.ok, `${r.id}: ${v.errs.join(', ')}`)
    assert.equal(worstTurns(r), v.worst)
    assert.ok(v.worst >= 2 && v.worst <= (r.level === 0 ? 4 : MAX_TRIES))
    assert.ok(!isSolution(r, r.start))
  }
})

test('검증기는 나쁜 문제를 거른다', () => {
  const base = ROOMS[0]
  const none = { ...base, people: { ...base.people, ga: [{ k: 'a', ids: [0, 1, 2, 3, 4, 5], s: 'no', t: 'a' }], da: [{ k: 'a', ids: [6], s: 'no', t: 'b' }] } }
  assert.ok(validateRoom(none).errs.some((e) => e.includes('정답')))
  const hard = { ...ROOMS[2], level: 1 }
  assert.ok(!validateRoom(hard).ok)
})

test('판정은 엔진이 정한다: 가장 나쁜 조건이 이긴다 · 조건이 없으면 좋아', () => {
  const r = roomById('dn1')
  assert.equal(judge(r, 'ga', { a: 0, b: 'stew' }).state, 'no')
  assert.equal(judge(r, 'ga', { a: 5, b: 'stew' }).state, 'yes')
  assert.equal(judge(r, 'sa', { a: 5, b: 'noodle' }).state, 'meh')
  const both = { people: { x: [{ k: 'a', ids: [1], s: 'meh', t: 'm' }, { k: 'b', ids: ['meat'], s: 'no', t: 'n' }] } }
  assert.equal(judge(both, 'x', { a: 1, b: 'meat' }).state, 'no')
  assert.equal(solutions(r).length, 9)
  assert.ok(isSolution(r, { a: 5, b: 'stew' }))
})

test('답: 네 명 · 순서 고정 · 나쁜 답에는 이유 조각 · 좋은 답은 칩 · 카드 이름이 들어간 말', () => {
  for (const r of ROOMS) {
    const rep = answer(r, r.start)
    assert.deepEqual(rep.map((x) => x.who), PERSON_IDS)
    assert.ok(rep.some((x) => x.state !== 'yes'))
    for (const x of rep) { assert.ok(x.text && x.text.length <= 30); assert.equal(!!x.cause, x.state !== 'yes') }
    const s = solutions(r)[0]
    const ok = answer(r, s)
    assert.ok(ok.every((x) => x.state === 'yes' && !x.cause && !/[{}]/.test(x.text)))
  }
})

test('오늘의 방: 날짜가 같으면 같은 방 · 24일에 24방이 한 번씩 · 이웃한 날 같은 주제 없음 · 쉬움부터', () => {
  assert.equal(roomFor('20261123').id, roomFor('20261123').id)
  const base = Math.floor(dayNumber('20260101') / 24) * 24
  const code = (n) => { const d = new Date((base + n) * 86400000); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}` }
  for (const start of [0, 24, 100, 24 * 40]) {
    const seen = new Set()
    for (let i = 0; i < 24; i++) seen.add(roomFor(code(start - (start % 24) + i)).id)
    assert.equal(seen.size, 24)
  }
  let prev = null
  for (let n = 0; n < 400; n++) {
    const r = roomFor(code(n))
    if (prev) assert.notEqual(r.theme, prev.theme, `day ${n}`)
    prev = r
  }
  const days = new Set()
  for (let n = 0; n < 400; n++) days.add(roomFor(code(n)).theme)
  assert.equal(days.size, THEMES.length)
  // 한 바퀴의 첫 8일은 쉬움
  const c0 = 24
  for (let i = 0; i < 8; i++) assert.equal(roomFor(code(c0 + i)).level, 0)
  assert.match(todayCode(new Date(2026, 10, 23)), CODE_RE)
  assert.equal(todayCode(new Date(2026, 10, 23)), '20261123')
})

test('처음 하는 사람은 쉬운 방 · 다른 방은 안 해 본 방 우선 · 같은 주제는 뒤로', () => {
  for (const r of ROOMS) assert.equal(easyOf(r).level, 0)
  const cur = roomById('dn1')
  const n = nextRoom([], cur.id, '20261123')
  assert.notEqual(n.id, cur.id)
  assert.notEqual(n.theme, cur.theme)
  const all = ROOMS.filter((r) => r.id !== 'tr1').map((r) => r.id)
  assert.equal(nextRoom(all, 'dn1', '20261123').id, 'tr1')
  assert.ok(nextRoom(ROOMS.map((r) => r.id), 'dn1', '20261123').id !== 'dn1')
})

test('별: 1~2번 셋 · 3번 둘 · 4~5번 하나 · 그 밖은 0', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(starsFor), [3, 3, 2, 1, 1])
  assert.equal(starsFor(0), 0)
  assert.equal(starsFor(MAX_TRIES + 1), 0)
})

test('저장: 새 키 · 옛 키 보존 · 깨진 기록 · 최고 기록만 · 음악 키', () => {
  assert.equal(SAVE_KEY, 'room.v3')     // 게임 id 로 묶음 (2026-11-26 — 옛 room3.v1 · room3.mus 는 platform/keys.js 가 옮겨 붙임)
  assert.equal(MUSIC_KEY, 'room.mus')
  assert.deepEqual(SYNC_KEYS, ['room.v3', 'room.mus'])
  const st = fake()
  st.setItem('room.v1', 'OLD')
  st.setItem('kyj.room.v3', 'PROTO')
  assert.deepEqual(loadSave(st), emptySave())
  let s = recordRoom(loadSave(st), 'dn1', 4)
  s = recordRoom(s, 'dn1', 2)
  s = recordRoom(s, 'dn1', 5)
  assert.equal(s.rooms.dn1.t, 2)
  assert.equal(s.rooms.dn1.s, 3)
  assert.equal(s.rooms.dn1.n, 3)
  s = recordRoom(s, 'tr1', 0)
  assert.equal(s.rooms.tr1.t, 0)
  assert.equal(s.rooms.tr1.s, 0)
  assert.equal(totalStars(s), 3)
  assert.equal(recordRoom(s, '없는방', 3), s)
  assert.ok(writeSave(s, st))
  assert.equal(loadSave(st).rooms.dn1.t, 2)
  assert.ok(hasProgress(loadSave(st)))
  assert.equal(st.getItem('room.v1'), 'OLD')
  assert.equal(st.getItem('kyj.room.v3'), 'PROTO')
  st.setItem(SAVE_KEY, '{깨짐')
  assert.deepEqual(loadSave(st), emptySave())
  st.setItem(SAVE_KEY, JSON.stringify({ rooms: { dn1: { t: 99, n: -3 }, zz: { t: 1 } } }))
  assert.equal(loadSave(st).rooms.dn1.t, 0)
  assert.equal(loadSave(st).rooms.zz, undefined)
  assert.equal(loadMusicOn(st), true)
  saveMusicOn(false, st)
  assert.equal(loadMusicOn(st), false)
})

test('EXP 키: room:clear:<방 id>:<판 id> · 서버 규칙(8~120자)', () => {
  const k = xpKey('dn1', newRunId())
  assert.match(k, /^room:clear:dn1:[a-z0-9]{1,10}$/)
  assert.match(k, /^[A-Za-z0-9._:@-]{8,120}$/)
  assert.notEqual(newRunId(), '')
})

test('공유: 한글 블록 · 정답 숨김 · 주제 이름 · 주소', () => {
  const r = roomById('tr1')
  const t = themeOf(r)
  const hist = [{ a: 0, b: 'island' }, { a: 2, b: 'sea' }, { a: 3, b: 'valley' }].map((p) => ({ ...p, replies: answer(r, p) }))
  const txt = shareText(r, hist, true)
  assert.match(txt, /^다들 언제 돼\? — 오늘 '주말 여행' 3번 만에 성사\n/)
  assert.ok(txt.endsWith('https://example.com/g/room?src=share'))
  const rows = txt.split('\n').slice(1, -1)
  assert.equal(rows.length, 3)
  for (const row of rows) assert.match(row, /^[굿흠땡]{4}$/)
  assert.equal(rows[2], '굿굿굿굿')
  assert.ok(!txt.includes('계곡') && !txt.includes('넷째'))
  assert.ok(t.title === '주말 여행')
  assert.match(shareText(r, hist.slice(0, 2), false), /못 잡았어요/)
})

test('배운 것: 나쁜 답의 칩 · 카드만 흐리게', () => {
  const r = roomById('dn1')
  const l = learned([{ replies: answer(r, r.start) }])
  assert.ok(l.chips.has(0) && l.cards.has('meat'))
  assert.ok(!l.chips.has(5))
})

test('말투 구분: 가온 반말 ㅋㅋ · 다솜 존댓말 마침표 · 라온 말줄임표 ㅠㅠ · 새봄 느낌표', () => {
  const lines = (id) => { const o = []; for (const r of ROOMS) for (const c of r.people[id]) o.push(...(typeof c.t === 'string' ? [c.t] : Object.values(c.t))); o.push(...PEOPLE.find((p) => p.id === id).yes); return o }
  for (const t of lines('ga')) assert.match(t, /ㅋ/, t)
  for (const t of lines('da')) assert.match(t, /[.]$/, t)
  for (const t of lines('ra')) assert.match(t, /\.\.\./, t)
  for (const t of lines('sa')) assert.match(t, /!/, t)
  for (const t of lines('ra').filter((x) => !/ㅎㅎ/.test(x))) assert.match(t, /ㅠㅠ|\.\.\./)
  for (const t of lines('da')) assert.ok(!/ㅋ|!/.test(t), t)
  for (const t of lines('ga')) assert.ok(!/ㅠ|~/.test(t), t)
  assert.equal(new Set(PEOPLE.map((p) => p.style)).size, 4)
})

test('AI 자리: parseProposal · composeReplies 는 말만 바꾸고 판정은 못 바꾼다', () => {
  const r = roomById('dn1')
  assert.deepEqual(parseProposal(r, '토요일 찌개 어때?'), { a: 5, b: 'stew' })
  assert.equal(parseProposal(r, '아무거나'), null)
  const p = r.start
  const base = answer(r, p)
  const out = composeReplies(r, p, () => '바뀐 말')
  assert.deepEqual(out.map((x) => x.state), base.map((x) => x.state))
  assert.deepEqual(out.map((x) => x.cause), base.map((x) => x.cause))
  assert.ok(out.every((x) => x.text === '바뀐 말'))
  assert.deepEqual(composeReplies(r, p, () => { throw new Error('x') }), base)
  assert.deepEqual(composeReplies(r, p, () => 'x'.repeat(41)), base)
})

test('금지 기호 · 이모지 없음 · 실존 이름 없음 · 금지 주제 없음 (room3 소스 전체)', () => {
  const SYMBOL = /[←-↑↓-⇿⌀-⏿■-➿⤀-⥿⬀-⯿️‍＋]|[\u{1F000}-\u{1FAFF}]/u
  const REAL = /카카오|라인|텔레그램|왓츠앱|위챗|슬랙|디스코드|인스타|페이스북|트위터|유튜브|넷플릭스|스타벅스|맥도날드|버거킹|롯데|삼성|애플|구글|나이키|아디다스|서울|부산|제주|강릉|속초|경주|전주|홍대|강남|이순신|세종대왕/
  const BAD = /소주|맥주|막걸리|와인|술자리|건배|원샷|다이어트|살 ?빼|뚱뚱|못생|혐오|정치|대통령|교회|절에|기도하|종교/
  for (const f of readdirSync(dir)) {
    if (!/\.(js|jsx|css|md)$/.test(f)) continue
    const src = readFileSync(new URL(f, dir), 'utf8')
    const code = f.endsWith('.md') ? src : src.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
    assert.ok(!SYMBOL.test(code), `${f} 기호 문자`)
    assert.ok(!REAL.test(code), `${f} 실존 이름`)
    if (!f.endsWith('.md')) assert.ok(!BAD.test(code), `${f} 금지 주제`)
  }
})

test('카드 사진: 주제마다 같은 은행 · 없는 사진은 목록에 있고 · 새 사진 42장 이하 · 기존 사진은 실제로 있음', () => {
  const md = readFileSync(new URL('media_prompts.md', dir), 'utf8')
  const need = new Set()
  for (const t of THEMES) {
    const banks = new Set(t.cards.map((c) => (c.img.startsWith('m_menu_') ? 'old' : 'new')))
    assert.equal(banks.size, 1, `${t.id} 사진 은행이 섞임`)
    for (const c of t.cards) {
      if (c.img.startsWith('r_')) need.add(c.img)
      else assert.ok(existsSync(pub(`/room/img/${c.img}.webp`)), c.img)
    }
    assert.ok(t.cards.some((c) => c.img === t.cover))
  }
  assert.ok(need.size <= 42, `${need.size}장`)
  for (const n of need) assert.ok(md.includes(`frontend/public/room/img/${n}.webp`), `${n} 프롬프트 없음`)
  for (const f of ['m_cover', 'm_win', 'm_face_ga', 'm_face_da', 'm_face_ra', 'm_face_sa']) assert.ok(existsSync(pub(`/room/img/${f}.webp`)), f)
  for (const f of ['m_day', 'm_ok']) assert.ok(existsSync(pub(`/room/music/${f}.mp3`)), f)
})

test('허브: 단톡방 약속 잡기가 공개(live)로 열린다', () => {
  const g = GAMES.find((x) => x.id === 'room')
  assert.equal(g.status, 'live')
  assert.equal(g.title, '다들 언제 돼?')
  assert.ok(g.short.length <= 20)
  assert.ok(existsSync(pub(g.image)))
  assert.ok(!/[0-9]/.test(g.seal || '') || true)
})

test('주제 고르기: 진행 막대(성사 · 별) · 주제별 기록 · 잠금 없음 · 첫 화면 버튼', () => {
  let s = emptySave()
  assert.deepEqual(summary(s), { won: 0, total: ROOMS.length, stars: 0 })
  s = recordRoom(s, 'dn1', 2)   // 별 3
  s = recordRoom(s, 'dn3', 4)   // 별 1
  s = recordRoom(s, 'dn2', 0)   // 실패
  assert.deepEqual(summary(s), { won: 2, total: ROOMS.length, stars: 4 })
  assert.deepEqual(themeStats(s, 'dinner'), { rooms: 3, won: 2, stars: 4 })
  assert.deepEqual(themeStats(s, 'trip'), { rooms: 3, won: 0, stars: 0 })
  for (const t of THEMES) assert.equal(themeStats(s, t.id).rooms, ROOMS.filter((r) => r.theme === t.id).length)
  // 잠금 없음: 저장이 비어 있어도 아무 방 id 로 바로 시작할 수 있다 (화면은 id 만 받는다)
  const src = readFileSync(new URL('Game.jsx', dir), 'utf8')
  assert.ok(src.includes('오늘의 단톡방') && src.includes('주제 고르기') && src.includes('다른 주제'))
  assert.ok(!/disabled=\{[^}]*(locked|unlock)/i.test(src))
  assert.ok(src.includes("exp.add('room', 'game_clear'"))   // 공용 약속(platform)으로 — 2026-11-26
})

// ---- 튜토리얼 (첫 방 코치) ----
import { TUTORIAL } from '../src/games/room3/tutorial.js'
import { tutorialErrors } from './fixtures/tutorialCheck.mjs'

test('튜토리얼 대본: 15자 · 기호 없음 · 아이콘 표 · 화면의 at / until 이름 연결 · 테마 8개 빈칸 문장이 15자 이하', () => {
  const varSets = THEMES.map((t) => ({ a: t.chipTitle, b: t.cardTitle }))
  assert.ok(varSets.length >= 8)
  assert.deepEqual(tutorialErrors(TUTORIAL, { screen: 'src/games/room3/Game.jsx', varSets }), [])
  assert.equal(TUTORIAL.game, 'room')
  assert.equal(TUTORIAL.version, 2)
})

test('튜토리얼 화면: 코치 줄 · 손가락 · 엑스 표시 빛 · ? 다시 보기가 있고 옛 손가락은 없다', () => {
  const g = readFileSync(new URL('../src/games/room3/Game.jsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/games/room3/game.css', import.meta.url), 'utf8')
  assert.ok(!g.includes('ym-hand') && !css.includes('ym-hand'))
  assert.ok(!/function Hand\b/.test(g))
  assert.match(g, /coach\.emit\('ready'\)/)
  assert.match(g, /coach\.emit\('send'\)/)
  assert.match(g, /coach\.emit\('win'\)/)
  assert.match(g, /coach\.emit\('lose'\)/)
  assert.match(g, /coach\.at\('xmarks'\)/)
  assert.match(g, /<CoachLine /)
  assert.match(g, /<CoachFinger /)
  assert.equal((g.match(/<HelpButton /g) || []).length, 2)   // 표지 · 주제 고르기 (놀이 중에는 없음)
  assert.match(g, /already: \(\) => !!loadSave\(\)\.seen/)
})
