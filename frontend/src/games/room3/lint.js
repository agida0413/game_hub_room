// 「다들 언제 돼?」 말 검사기 — 모든 방 x 모든 제안 x 네 명의 답을 뽑아 제안과 답의 뜻이 맞는지 본다.
//   시험(tests/room3_text.test.mjs)과 측정 도구가 같이 쓰는 순수 함수. 걸린 것 하나가 { room, who, a, b, rule, text } 한 줄.
//   규칙
//    multi      : 여러 카드에 걸린 조건인데 이유가 하나뿐(카드마다 자기 이유가 아님)
//    other      : 이유가 같은 주제의 다른 카드 이름을 말함 (예: 케이크 제안에 '책은 많아')
//    kw         : 이유의 낱말이 그 카드와 안 맞음 (예: 목도리 제안에 '키울 수 있는 게')
//    chipword   : 이유가 칩 이름(요일)과 어긋남 (예: 일요일 조건인데 '금요일은 …')
//    cardinchip : 칩(a) 조건의 이유에 카드 이름이 들어감
//    shape      : 빈 글 · 30자 초과 · 안 채운 { } · 말투(가온 ㅋ / 다솜 마침표 / 라온 말줄임표 / 새봄 느낌표)
//    dup        : 한 조건의 카드별 이유가 서로 같음
import { PEOPLE, PERSON_IDS, ROOMS as ALL_ROOMS, answer, cardName, reasonTexts, themeOf } from './engine.js'

// 낱말 -> 뜻 태그. 이유에 이 낱말이 있으면 그 카드(themes.js 의 cards[].tags)가 같은 태그를 가져야 한다.
//   새 카드는 뜻이 맞는 태그를 달고, 새 이유 낱말은 여기에 한 줄 더하면 방 전체가 자동으로 검사된다 (카드 id 표를 따로 고치지 않는다).
export const TAG_WORDS = [
  [/키울|키우/, 'grow'],
  [/밀가루/, 'flour'],
  [/날것/, 'raw'],
  [/파도/, 'wave'],
  [/배 타|배가/, 'boat'],
  [/물살/, 'current'],
  [/모기/, 'mosquito'],
  [/벌레/, 'creepy'],
  [/모래/, 'sand'],
  [/높은/, 'high'],
  [/숨차/, 'breathless'],
  [/시끄|소음|소란/, 'loud'],
  [/먼지/, 'dust'],
  [/시들/, 'wilt'],
  [/먹으면 끝/, 'eaten'],
  [/먹기만/, 'eatonly'],
  [/무서운|무서워/, 'scary'],
  [/슬픈/, 'sad'],
  [/혼자 해서/, 'solo'],
  [/구경만/, 'sightsee'],
  [/앉아만/, 'sitting'],
  [/머리 말리/, 'hair'],
  [/어깨/, 'shoulder'],
  [/이웃/, 'neighbor'],
  [/털에/, 'fur'],
  [/흔해|너무 흔/, 'common'],
]
const DAYS = ['월', '화', '수', '목', '금', '토', '일']

// 이름 하나가 글에 들어 있는지 (한 글자 이름은 앞뒤를 본다)
const nameRe = (n) => (n.length >= 2 ? new RegExp(n.replace(/ /g, ' ?')) : new RegExp(`(^|[^가-힣])${n}(은|는|이|가|도|을|를|이랑|과|와|\\s|$)`))

export function auditTexts(rooms = ALL_ROOMS) {
  const bad = []
  const add = (room, who, p, rule, text) => bad.push({ room: room.id, who, a: p.a, b: p.b, rule, text })
  let lines = 0
  for (const room of rooms) {
    const theme = themeOf(room)
    const isWeek = theme.chips.length === 7 && theme.chips.every((c, i) => c.short === DAYS[i])
    for (const who of PERSON_IDS) {
      for (const c of room.people[who]) {
        const p0 = { a: c.k === 'a' ? c.ids[0] : theme.chips[0].id, b: c.k === 'b' ? c.ids[0] : theme.cards[0].id }
        if (c.k === 'b' && c.ids.length > 1 && typeof c.t === 'string') add(room, who, p0, 'multi', c.t)
        const ts = reasonTexts(c)
        if (typeof c.t !== 'string' && new Set(ts).size !== ts.length) add(room, who, p0, 'dup', ts.join(' / '))
      }
    }
    for (const ch of theme.chips) {
      for (const cd of theme.cards) {
        const p = { a: ch.id, b: cd.id }
        for (const r of answer(room, p)) {
          lines++
          const t = r.text
          if (!t || t.length > 30 || /[{}]/.test(t)) add(room, r.who, p, 'shape', t)
          if (r.who === 'ga' && !/ㅋ/.test(t)) add(room, r.who, p, 'shape', t)
          if (r.who === 'da' && !/[.]$/.test(t)) add(room, r.who, p, 'shape', t)
          if (r.who === 'ra' && !/\.\.\./.test(t)) add(room, r.who, p, 'shape', t)
          if (r.who === 'sa' && !/!/.test(t)) add(room, r.who, p, 'shape', t)
          if (r.state === 'yes') continue
          const cond = room.people[r.who].find((c) => reasonTexts(c).includes(t) && c.k === r.cause.k && JSON.stringify(c.ids) === JSON.stringify(r.cause.ids))
          if (!cond) { add(room, r.who, p, 'shape', t); continue }
          if (cond.k === 'a') {
            for (const c of theme.cards) if (nameRe(c.name).test(t)) add(room, r.who, p, 'cardinchip', `${c.name}: ${t}`)
            if (isWeek && !/부터|까지|평일|주말/.test(t)) {
              for (const m of t.matchAll(/([월화수목금토일])요일/g)) if (!cond.ids.includes(DAYS.indexOf(m[1]))) add(room, r.who, p, 'chipword', t)
            }
            continue
          }
          for (const c of theme.cards) {
            // '보드 카페' 안의 '카페' 처럼 더 긴 카드 이름에 들어 있는 낱말은 그 긴 이름으로 본다
            const rest = theme.cards.filter((d) => d.id !== c.id && d.name.includes(c.name)).reduce((s, d) => s.split(d.name).join(' '), t)
            if (c.id !== p.b && nameRe(c.name).test(rest)) add(room, r.who, p, 'other', `${c.name}: ${t}`)
          }
          const tagsOf = theme.cards.find((c) => c.id === p.b).tags || []
          for (const [re, tag] of TAG_WORDS) if (re.test(t) && !tagsOf.includes(tag)) add(room, r.who, p, 'kw', `${cardName(theme, p.b)}: ${t}`)
        }
      }
    }
  }
  return { bad, lines }
}
