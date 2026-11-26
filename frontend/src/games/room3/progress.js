// 「단톡방 약속 잡기」 정식판 — 진행 저장 · 음악 켜기 · EXP 키 (순수 · localStorage 는 try/catch)
//   저장 키 'room.v3' · 음악 'room.mus' — 게임 id 로 묶음(2026-11-26, 옛 'room3.v1' · 'room3.mus' 는 platform/keys.js 가 한 번 옮겨 붙임)
//   (옛 'room.v1' · 시제품 'kyj.room.v3' 는 건드리지 않는다)
//   저장 모양: { v: 1, rooms: { <방 id>: { t: 최소 제안 수(성사한 적 있을 때, 없으면 0), s: 최고 별, n: 해 본 횟수 } }, seen: 손가락 안내를 봤는지 }
import { ROOMS, starsFor, MAX_TRIES } from './engine.js'

export const SAVE_KEY = 'room.v3'
export const MUSIC_KEY = 'room.mus'
export const SYNC_KEYS = [SAVE_KEY, MUSIC_KEY]

const ids = new Set(ROOMS.map((r) => r.id))
export const emptySave = () => ({ v: 1, rooms: {}, seen: false })

function store(s) {
  if (s) return s
  try { return typeof localStorage !== 'undefined' ? localStorage : null } catch { return null }
}

export function loadSave(storage) {
  const out = emptySave()
  try {
    const raw = store(storage)?.getItem(SAVE_KEY)
    if (!raw) return out
    const j = JSON.parse(raw)
    if (!j || typeof j !== 'object') return out
    for (const [id, v] of Object.entries(j.rooms || {})) {
      if (!ids.has(id) || !v || typeof v !== 'object') continue
      const t = Number.isInteger(v.t) && v.t >= 1 && v.t <= MAX_TRIES ? v.t : 0
      const n = Number.isInteger(v.n) && v.n >= 1 && v.n <= 9999 ? v.n : 1
      out.rooms[id] = { t, s: starsFor(t), n }
    }
    out.seen = j.seen === true
  } catch { /* 깨진 기록 — 처음부터 */ }
  return out
}
export function writeSave(save, storage) {
  try { store(storage)?.setItem(SAVE_KEY, JSON.stringify(save)); return true } catch { return false }
}

// 방 하나가 끝났다 (성사면 tries, 실패면 0) — 더 좋은 기록만 남긴다. 새 저장본을 돌려준다
export function recordRoom(save, roomId, tries) {
  if (!ids.has(roomId)) return save
  const old = save.rooms[roomId]
  const won = Number.isInteger(tries) && tries >= 1 && tries <= MAX_TRIES
  const best = won ? (old && old.t ? Math.min(old.t, tries) : tries) : (old ? old.t : 0)
  return { ...save, rooms: { ...save.rooms, [roomId]: { t: best, s: starsFor(best), n: (old ? old.n : 0) + 1 } } }
}
export const playedIds = (save) => Object.keys(save.rooms)
export const hasProgress = (save) => Object.keys(save.rooms).length > 0
export const totalStars = (save) => Object.values(save.rooms).reduce((n, v) => n + v.s, 0)
export const markSeen = (save) => ({ ...save, seen: true })

export function loadMusicOn(storage) {
  try { return store(storage)?.getItem(MUSIC_KEY) !== '0' } catch { return true }
}
export function saveMusicOn(on, storage) {
  try { store(storage)?.setItem(MUSIC_KEY, on ? '1' : '0') } catch { /* 저장 불가 */ }
}

// 판 id — EXP 키에 쓴다 (같은 판은 서버가 한 번만, 반복은 서버 하루 상한 안에서)
export const newRunId = () => (Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36)).slice(-10)
export const xpKey = (roomId, runId) => `room:clear:${roomId}:${runId}`

// 주제 고르기 화면 — 진행 막대와 주제별 기록 (성사 = 한 번이라도 약속을 잡은 방)
export function summary(save) {
  const won = ROOMS.filter((r) => save.rooms[r.id]?.t > 0).length
  return { won, total: ROOMS.length, stars: totalStars(save) }
}
export function themeStats(save, themeId) {
  const rs = ROOMS.filter((r) => r.theme === themeId)
  return {
    rooms: rs.length,
    won: rs.filter((r) => save.rooms[r.id]?.t > 0).length,
    stars: rs.reduce((n, r) => n + (save.rooms[r.id]?.s || 0), 0),
  }
}
