// 게임 데이터 스냅숏 — 배치(파이썬)가 쓰는 주제 · 기존 사례 목록과, 파이썬 검증기가 JS 엔진과 같은 답을 내는지 보는 시험 자료
//   저장소 루트에서: node tools/game_content/export_snapshots.mjs   (로컬에 node 가 없으면 node:20-slim 컨테이너로)
//   게임 데이터나 검증 규칙(frontend/src/games/search2 · room3)이 바뀌면 다시 돌리고 같이 커밋한다.
//   case_batch 의 시험(test_games_sync.py)이 스냅숏과 프론트 원본이 어긋나면 실패해서 알려 준다.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = new URL('../../', import.meta.url)
const out = (rel, data) => {
  const p = fileURLToPath(new URL(rel, root))
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify(data, null, 1) + '\n')
  console.log(`  ${rel}`)
}

const R = await import(new URL('frontend/src/games/room3/engine.js', root))


// ---- 다들 언제 돼?: 주제 (배치가 이 주제 안에서 새 방을 만든다) · 방마다 JS 검증 결과
out('case_batch/batch_app/games/data/room3_themes.json', R.THEMES.map((t) => ({
  id: t.id, title: t.title, chipTitle: t.chipTitle, cardTitle: t.cardTitle, go: t.go, cover: t.cover,
  chips: t.chips.map((c) => ({ id: c.id, short: c.short, full: c.full })),
  cards: t.cards.map((c) => ({ id: c.id, name: c.name, ic: c.ic, img: c.img })),
})))

const clone = (o) => JSON.parse(JSON.stringify(o))
const variants = []
const push = (name, room) => variants.push({ name, room, js: R.validateRoom(room), solutions: R.solutions(room).length })
for (const r of R.ROOMS) push(r.id, r)
// 일부러 망가뜨린 방 — 파이썬도 같은 이유로 떨어뜨려야 한다
for (const r of R.ROOMS.slice(0, 8)) {
  const lv = clone(r); lv.level = (r.level + 1) % 3; push(`${r.id}:level`, lv)
  const st = clone(r); st.start = R.solutions(r)[0]; push(`${r.id}:start`, st)
  const all = clone(r); all.people.ga = [{ k: 'a', ids: R.themeOf(r).chips.map((c) => c.id), s: 'no', t: '다 안 됨ㅋㅋ' }]; push(`${r.id}:all`, all)
  const long = clone(r); long.people.da[0].t = '가'.repeat(31); push(`${r.id}:long`, long)
  const none = clone(r); none.people.sa = []; push(`${r.id}:none`, none)
  const bad = clone(r); bad.people.ra[0].ids = bad.people.ra[0].k === 'a' ? [99] : ['nothing']; push(`${r.id}:badid`, bad)
}
out('case_batch/tests/fixtures/room3_parity.json', variants)
console.log(`주제 ${R.THEMES.length} · 방 ${R.ROOMS.length} · 검증 비교 ${variants.length}`)
