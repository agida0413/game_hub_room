// 「단톡방 약속 잡기」 정식판 — 네 명 모두에게 '좋아'를 받아라. 글자 칩 하나 + 사진 카드 하나를 보내면 네 명이 답한다.
//   판정은 engine.js (순수) · 방 데이터 rooms.js · 주제 themes.js · 저장 progress.js. 사진은 /room/img (없으면 아이콘 카드).
//   아이콘은 lucide-react 뿐 (이모지 · 기호 문자 없음).
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bath, Bike, BookOpen, Building2, Cake, Check, CircleHelp, CookingPot, Coffee, Dices, Drama, Droplets, Drumstick, Feather, Fish, Flower2, Footprints, Frown,
  Ghost, Goal, IceCreamCone, Landmark, Laugh, Meh, Mic, Mountain, Music, PersonStanding, Palmtree, Pizza, Projector, RotateCcw, Rocket, Route, Salad, Send,
  Share2, Shell, Shirt, Smile, Soup, Sprout, Star, Sunset, Swords, Target, Trees, TreePine, Tv, UtensilsCrossed, Beef, VolumeX, Waves, X, Shuffle, ArrowLeft, LayoutGrid,
} from 'lucide-react'
import { exp, share as shareGame, shareUrl, track } from '../../platform/index.js'   // 막간 공용 약속만 (허브 · 다른 게임 · 앱 전역은 가져오지 않는다)
import { replySound } from './sfx.js'
import {
  MAX_TRIES, PEOPLE, ROOMS, STATE_LABEL, THEMES, cardName, chipName, composeReplies, easyOf, isSolution, learned, nextRoom, roomById, roomFor, shareText, solutions, SHARE_URL,
  resultLabel, starsFor, themeOf, todayCode,
} from './engine.js'
import { LEVELS } from './themes.js'
import { hasProgress, loadMusicOn, loadSave, markSeen, newRunId, playedIds, recordRoom, saveMusicOn, summary, themeStats, totalStars, writeSave, xpKey } from './progress.js'
import './game.css'
import { CoachFinger, CoachLine, HelpButton, MoreGames, useCoach, useFirstTouch, useRunGuard } from '../../platform/react.js'
import { TUTORIAL } from './tutorial.js'

const ICONS = {
  Bath, Bike, BookOpen, Building2, Cake, CookingPot, Coffee, Dices, Drama, Droplets, Drumstick, Feather, Fish, Flower2, Footprints, Ghost, Goal, IceCreamCone,
  Landmark, Laugh, Mic, Mountain, PersonStanding, Palmtree, Pizza, Projector, Rocket, Route, Salad, Shell, Shirt, Soup, Sprout, Sunset, Swords, Target, Trees,
  TreePine, Tv, UtensilsCrossed, Beef, Waves,
}
const TINT = { ga: '#e0813a', da: '#4a90a4', ra: '#8c7ac0', sa: '#e0607a' }
// 사진 뒤쪽에 사람이 작게 나온 찌개 사진은 가운데 음식만 보이게 잘라 쓴다
const CROP = { m_menu_stew: { objectPosition: '45% 100%', transform: 'scale(1.45)', transformOrigin: '45% 85%' } }
const chipShort = (theme, id) => theme.chips.find((c) => c.id === id)?.short || ''
const hide = (e) => { e.currentTarget.style.display = 'none' }

function Stars({ n, size = 22 }) {
  return <span className="ym-st" role="img" aria-label={`별 ${n}개`}>{[0, 1, 2].map((i) => <Star key={i} size={size} strokeWidth={2} fill={i < n ? 'currentColor' : 'none'} />)}</span>
}
function StateIcon({ s, size }) {
  const P = { size, strokeWidth: 2.4 }
  if (s === 'yes') return <Smile {...P} />
  if (s === 'meh') return <Meh {...P} />
  if (s === 'no') return <Frown {...P} />
  return <CircleHelp {...P} />
}
function Face({ p }) {
  return (
    <span className="ym-av" style={{ background: TINT[p.id] }} aria-hidden="true">
      <b>{p.name[0]}</b>
      <img src={`/room/img/m_face_${p.id}.webp`} alt="" draggable="false" onError={hide} />
    </span>
  )
}
function Card({ card, on, bad, glow, finger, onPick, still, disabled }) {
  const Ic = ICONS[card.ic] || CircleHelp
  const inner = (
    <>
      <Ic className="ic" size={34} strokeWidth={1.8} />
      <img src={`/room/img/${card.img}.webp`} alt="" draggable="false" style={CROP[card.img]} onError={hide} />
      <span className="lb">{card.name}</span>
      {on ? <span className="ym-ck"><Check size={14} strokeWidth={3.5} /></span> : null}
      {bad ? <span className="ym-x" aria-label="안 되는 카드"><X size={13} strokeWidth={3.5} /></span> : null}
    </>
  )
  if (still) return <div className="ym-menu" aria-label={card.name}>{inner}</div>
  return (
    <span className="ym-cell">
      <button type="button" className={'ym-menu' + (on ? ' on' : '') + (bad ? ' ym-bad' : '') + (glow ? ' onb-glow' : '')} data-card={card.id} aria-pressed={on} aria-label={card.name} disabled={disabled} onClick={onPick}>{inner}</button>
      {finger ? <CoachFinger style={{ left: '50%', top: '55%' }} /> : null}
    </span>
  )
}

function useMusic() {
  const au = useRef(null)
  const ok = useRef(null)
  const [on, setOn] = useState(() => loadMusicOn())
  const play = () => {
    try {
      if (!au.current) { au.current = new Audio('/room/music/m_day.mp3'); au.current.loop = true; au.current.volume = 0.35 }
      if (on && au.current.paused) au.current.play().catch(() => {})
    } catch { /* 소리 없음 */ }
  }
  const toggle = () => {
    const next = !on
    setOn(next)
    saveMusicOn(next)
    try {
      if (next && !au.current) { au.current = new Audio('/room/music/m_day.mp3'); au.current.loop = true; au.current.volume = 0.35 }
      if (au.current) { if (next) au.current.play().catch(() => {}); else au.current.pause() }
      if (!next && ok.current) ok.current.pause()
    } catch { /* 소리 없음 */ }
  }
  const win = () => {
    try {
      if (!on) return
      au.current?.pause()
      if (!ok.current) { ok.current = new Audio('/room/music/m_ok.mp3'); ok.current.volume = 0.4 }
      ok.current.currentTime = 0
      ok.current.play().catch(() => {})
    } catch { /* 소리 없음 */ }
  }
  const back = () => { try { ok.current?.pause(); if (on) au.current?.play().catch(() => {}) } catch { /* 소리 없음 */ } }
  useEffect(() => () => { try { au.current?.pause(); ok.current?.pause() } catch { /* 소리 없음 */ } }, [])
  return { on, play, toggle, win, back }
}

// 칩 줄 모양 — 7칸(요일)은 한 줄, 글자가 짧으면 한 줄, 길면 3칸씩 두 줄
const chipCols = (theme) => (theme.chips.length === 7 ? 7 : Math.max(...theme.chips.map((c) => c.short.length)) <= 3 ? theme.chips.length : 3)

export default function Game({ roomId }) {
  const [save, setSave] = useState(() => loadSave())
  const code = useMemo(() => todayCode(), [])
  const [rid, setRid] = useState(() => {
    const given = roomById(roomId || '')
    if (given) return given.id
    const today = roomFor(code)
    return (hasProgress(loadSave()) ? today : easyOf(today)).id
  })
  const room = roomById(rid)
  const theme = themeOf(room)
  const mus = useMusic()
  const [phase, setPhase] = useState('cover')   // cover · play · win · lose · result
  useRunGuard(phase === 'play')
  // 표지 · 주제 고르기에도 같은 배경음악(m_day — 판 음악과 같은 곡이라 판에 들어가도 끊기지 않는다) — 첫 터치에 시작, 꺼 둔 사람에게는 안 난다
  useFirstTouch(phase === 'cover' || phase === 'topics' || phase === 'rooms', mus.play)
  const [history, setHistory] = useState([])
  const [sel, setSel] = useState({ a: null, b: null })
  const [shown, setShown] = useState(4)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const started = useRef(false)
  const noteT = useRef(null)
  const runId = useRef(newRunId())
  // 첫 방 안내(코치) - 칩 · 카드 고르기, 보내기, 첫 답이 온 뒤 엑스 표시 읽기. 이미 해 본 기록(첫 보내기 뒤)이 있으면 자동으로는 안 뜸('?' 로 다시)
  const coach = useCoach(TUTORIAL, {
    state: phase,
    vars: { a: theme.chipTitle, b: theme.cardTitle },
    already: () => !!loadSave().seen,
  })
  const picked = sel.a !== null && !!sel.b
  useEffect(() => { if (picked && history.length === 0) coach.emit('ready') }, [picked]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { track('room', 'open') }, [])
  useEffect(() => () => clearTimeout(noteT.current), [])

  const last = history[history.length - 1]
  const won = phase === 'win' || (phase === 'result' && !!last && isSolution(room, last))
  const prev = save.rooms[rid]

  const finish = (tries, ok) => {
    const ns = recordRoom(save, rid, ok ? tries : 0)
    setSave(ns)
    writeSave(ns)
    exp.add('room', 'game_clear', xpKey(rid, runId.current))
    if (ok) coach.emit('win')
    else coach.emit('lose')
    if (ok) track('room', 'clear')
    track('room', 'ab', { label: resultLabel(rid, tries, ok) })   // 방별 결과 지표 — 방 id · 제안 수만
  }

  // 답이 하나씩 올라온다 — 입력 중 점 세 개 뒤 첫 답, 이어서 한 명씩
  useEffect(() => {
    if (!busy || !last) return undefined
    if (shown >= 4) {
      const t = setTimeout(() => {
        const ok = isSolution(room, last)
        if (ok) { mus.win(); finish(history.length, true); setPhase('win'); setBusy(false) }
        else if (history.length >= MAX_TRIES) { finish(history.length, false); setPhase('lose'); setBusy(false) }
        else setBusy(false)
      }, 900)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => { replySound(last.replies[shown].state, mus.on); setShown(shown + 1) }, shown === 0 ? 900 : 450)
    return () => clearTimeout(t)
  }, [busy, shown, history.length])   // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    mus.play()
    if (!started.current) { started.current = true; track('room', 'start') }
    setPhase('play')
  }
  const send = () => {
    if (busy || sel.a === null || !sel.b) return
    mus.play()
    coach.emit('send')
    if (!save.seen) { const ns = markSeen(save); setSave(ns); writeSave(ns) }
    setHistory((h) => [...h, { a: sel.a, b: sel.b, replies: composeReplies(room, { a: sel.a, b: sel.b }) }])
    setShown(0)
    setBusy(true)
  }
  const reset = () => { setHistory([]); setSel({ a: null, b: null }); setShown(4); setBusy(false); runId.current = newRunId() }
  const again = () => { mus.back(); mus.play(); reset(); setPhase('play') }
  const other = () => {
    mus.back(); mus.play()
    setRid(nextRoom(playedIds(save), rid, code).id)
    reset()
    setPhase('cover')
  }
  // 주제 고르기 — 잠금 없이 아무 방이나 바로 (다시 하기도 된다)
  const [themeSel, setThemeSel] = useState(null)
  const toTopics = () => { mus.back(); setThemeSel(null); setPhase('topics') }
  const pickRoom = (id) => {
    mus.back(); mus.play()
    setRid(id)
    reset()
    if (!started.current) { started.current = true; track('room', 'start') }
    setPhase('play')
  }
  // '?' - 안내를 처음부터 다시 보며 쉬운 방으로
  const replayGuide = () => {
    coach.replay()
    mus.back(); mus.play()
    setRid(easyOf(roomFor(code)).id)
    reset()
    if (!started.current) { started.current = true; track('room', 'start') }
    setPhase('play')
  }
  const flash = (m) => { setNote(m); clearTimeout(noteT.current); noteT.current = setTimeout(() => setNote(''), 1800) }

  const url = shareUrl('room', String(rid))   // 도전 링크도 게임별 미리보기 주소로 (src.js · 서버 go)
  async function share() {
    // 공유 버튼 누름 횟수 (지표 share — platform share 가 센다) — 도전장은 공유에 합쳤다(2라운드): 공유 글에 이 방 주소
    const r = await shareGame('room', shareText(room, history, won).replace(SHARE_URL, url))
    if (r === 'copied') flash('복사했어요')
    else if (r === 'fail') flash('복사하지 못했어요')
  }

  const tries = history.length
  const stars = won ? starsFor(tries) : 0
  const sol = solutions(room)[0]
  const coverImg = `url(/room/img/${theme.cover}.webp), url(/room/img/m_cover.webp)`
  const solCard = theme.cards.find((c) => c.id === sol.b)

  if (phase === 'cover') {
    return (
      <main className="ym" data-phase="cover" data-room={rid}>
        <div className="ym-cv" style={{ backgroundImage: coverImg }}>
          <span style={{ position: 'absolute', top: 12, left: 12 }}><button type="button" className="ym-mus" aria-label="음악" data-act="music" onClick={mus.toggle}>{mus.on ? <Music size={22} strokeWidth={2.2} /> : <VolumeX size={22} strokeWidth={2.2} />}</button></span>
          <span style={{ position: 'absolute', top: 12, right: 12 }}><HelpButton onClick={replayGuide} theme="light" /></span>
          <span className="ym-tag" data-tag>{`${theme.title} · ${LEVELS[room.level]}`}</span>
          <h1 className="ym-h">다들 언제 돼?</h1>
          <p className="ym-p">{"네 명 모두의 '좋아' 받기"}</p>
          {prev ? <p className="ym-sr">{prev.t ? `이 방 ${prev.t}번 만에 성사` : '이 방은 아직 못 잡았어요'}</p> : totalStars(save) > 0 ? <p className="ym-sr">{`모은 별 ${totalStars(save)}개`}</p> : null}
          <button type="button" className="ym-btn" data-act="start" onClick={start}>{prev ? '오늘의 단톡방 다시' : '오늘의 단톡방'}</button>
          <button type="button" className="ym-btn sub" data-act="topics" onClick={toTopics}><LayoutGrid size={22} strokeWidth={2.5} />주제 고르기</button>
        </div>
      </main>
    )
  }

  if (phase === 'topics' || phase === 'rooms') {
    const sm = summary(save)
    const th = themeSel ? THEMES.find((t) => t.id === themeSel) : null
    return (
      <main className="ym" data-phase={phase}>
        <div className="ym-hd">
          <button type="button" className="ym-mus" aria-label="뒤로" data-act="back" onClick={() => (th ? (setThemeSel(null), setPhase('topics')) : setPhase('cover'))}><ArrowLeft size={22} strokeWidth={2.5} /></button>
          <h2>{th ? th.title : '주제 고르기'}</h2>
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            <button type="button" className="ym-mus" aria-label="음악" data-act="music" onClick={mus.toggle}>{mus.on ? <Music size={22} strokeWidth={2.2} /> : <VolumeX size={22} strokeWidth={2.2} />}</button>
            <HelpButton onClick={replayGuide} theme="light" />
          </span>
        </div>
        <div className="ym-pg" data-progress>
          <div className="ym-pgt"><span>{`성사 ${sm.won} / ${sm.total}`}</span><span className="ym-st"><Star size={18} fill="currentColor" strokeWidth={2} />{` ${sm.stars}`}</span></div>
          <div className="ym-bar" role="progressbar" aria-valuemin={0} aria-valuemax={sm.total} aria-valuenow={sm.won}><i style={{ width: `${(sm.won / sm.total) * 100}%` }} /></div>
        </div>
        {!th ? (
          <div className="ym-th" role="list">
            {THEMES.map((t) => {
              const st = themeStats(save, t.id)
              const Ic = ICONS[t.cards[0].ic] || CircleHelp
              return (
                <button key={t.id} type="button" role="listitem" className="ym-tc" data-theme={t.id} onClick={() => { setThemeSel(t.id); setPhase('rooms') }}>
                  <Ic className="ic" size={36} strokeWidth={1.8} />
                  <img src={`/room/img/${t.cover}.webp`} alt="" draggable="false" onError={hide} />
                  <span className="lb"><b>{t.title}</b><small>{`방 ${st.rooms} · 성사 ${st.won}`}<Star size={13} fill="currentColor" strokeWidth={2} />{st.stars}</small></span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="ym-rl" data-rooms>
            {ROOMS.filter((r) => r.theme === th.id).sort((x, y) => x.level - y.level).map((r) => {
              const v = save.rooms[r.id]
              return (
                <button key={r.id} type="button" className="ym-rr" data-room-id={r.id} onClick={() => pickRoom(r.id)}>
                  <span className={'lv l' + r.level}>{LEVELS[r.level]}</span>
                  <span className="tt">{r.title}<small>{v ? (v.t ? `${v.t}번 만에 성사` : '아직 못 잡았어요') : '아직 안 했어요'}</small></span>
                  {v ? <Stars n={v.s} size={20} /> : null}
                </button>
              )
            })}
          </div>
        )}
      </main>
    )
  }

  if (phase === 'win') {
    return (
      <main className="ym" data-phase="win">
        <div className="ym-cv" style={{ backgroundImage: 'url(/room/img/m_win.webp)' }}>
          <h1 className="ym-h">약속 성사</h1>
          <Stars n={stars} size={40} />
          <p className="ym-p">{`${tries}번 만에 ${chipName(theme, last.a)} ${cardName(theme, last.b)}`}</p>
          <button type="button" className="ym-btn" data-act="result" onClick={() => setPhase('result')}>결과 보기</button>
        </div>
      </main>
    )
  }

  if (phase === 'lose') {
    return (
      <main className="ym" data-phase="lose">
        <div className="ym-cv pale" style={{ backgroundImage: 'url(/room/img/m_cover.webp)' }}>
          <h1 className="ym-h">약속을 못 잡았어요</h1>
          <p className="ym-p">정답은 이 조합이었어요</p>
          <div className="ym-ans" data-answer>
            <span className="dd">{chipName(theme, sol.a)}</span>
            <Card card={solCard} still />
          </div>
          <button type="button" className="ym-btn" data-act="result" onClick={() => setPhase('result')}>결과 보기</button>
        </div>
      </main>
    )
  }

  if (phase === 'result') {
    return (
      <main className="ym" data-phase="result">
        <div className="ym-cv" style={{ backgroundImage: `url(/room/img/${won ? 'm_win' : 'm_cover'}.webp)` }}>
          <span className="ym-tag">{theme.title}</span>
          <h1 className="ym-h">{won ? `${tries}번 만에 약속 성사` : '약속을 못 잡았어요'}</h1>
          {won ? <Stars n={stars} size={34} /> : null}
          <div className="ym-card" data-share>
            <div className="ym-grid" role="img" aria-label="시도별 답">
              {PEOPLE.map((p) => <span key={p.id} className="fc"><Face p={p} /></span>)}
              {history.map((h, i) => h.replies.map((r) => (
                <span key={`${i}${r.who}`} className={'ym-mini ' + r.state} aria-label={STATE_LABEL[r.state]}><StateIcon s={r.state} size={24} /></span>
              )))}
            </div>
          </div>
          <p className="ym-note" role="status">{note}</p>
          <div className="ym-row">
            <button type="button" className="ym-btn" data-act="share" onClick={share}><Share2 size={22} strokeWidth={2.5} />공유</button>
            <button type="button" className="ym-btn" data-act="other" onClick={other}><Shuffle size={22} strokeWidth={2.5} />다른 방</button>
          </div>
          <div className="ym-row">
            <button type="button" className="ym-btn sub sm" data-act="topics" onClick={toTopics}><LayoutGrid size={20} strokeWidth={2.5} />다른 주제</button>
            <button type="button" className="ym-btn sub sm" data-act="again" onClick={again}><RotateCcw size={20} strokeWidth={2.5} />다시</button>
          </div>
          <MoreGames game="room" />
        </div>
      </main>
    )
  }

  // 놀이 화면
  const rev = last ? last.replies.slice(0, shown) : []
  const lrn = learned(history.map((h, i) => (i === history.length - 1 ? { ...h, replies: rev } : h)))
  const showPick = history.length === 0 && (coach.at('pick') || coach.at('send'))
  const showX = coach.is('xmark') && !!last && !busy && (lrn.chips.size > 0 || lrn.cards.size > 0)
  const ready = sel.a !== null && !!sel.b
  return (
    <main className="ym" data-phase="play" data-room={rid}>
      <div className="ym-top">
        <div className="ym-chip" data-chip>{`${theme.title} · 제안 ${Math.min(busy ? tries : tries + 1, MAX_TRIES)}/${MAX_TRIES}`}</div>
        <button type="button" className="ym-mus" aria-label="음악" onClick={mus.toggle}>{mus.on ? <Music size={22} strokeWidth={2.2} /> : <VolumeX size={22} strokeWidth={2.2} />}</button>
      </div>
      <div className="ym-faces">
        {PEOPLE.map((p, i) => {
          const cur = rev[i]
          return (
            <div key={p.id} className="ym-pc" data-who={p.id}>
              <span className="ym-big">
                <Face p={p} />
                <span key={cur ? `${tries}${cur.state}` : 'q'} className={'ym-bd ' + (cur ? cur.state + ' pop' : 'q')} aria-label={cur ? STATE_LABEL[cur.state] : '아직 몰라요'}><StateIcon s={cur ? cur.state : 'q'} size={18} /></span>
              </span>
              <span className="ym-nm">{p.name}</span>
              <span className="ym-hist">
                {history.slice(0, -1).map((h, k) => <span key={k} className={'ym-mini ' + h.replies[i].state} aria-label={STATE_LABEL[h.replies[i].state]}><StateIcon s={h.replies[i].state} size={14} /></span>)}
              </span>
            </div>
          )
        })}
      </div>
      <div className="ym-chat" aria-live="polite" data-chat>
        {!last && showPick ? <CoachLine coach={coach} theme="light" /> : null}
        {!last && !showPick ? <div className="ym-hint">{`${theme.chipTitle} 하나, ${theme.cardTitle} 하나를 골라 보내요`}</div> : null}
        {rev.map((r) => {
          const p = PEOPLE.find((x) => x.id === r.who)
          return (
            <div key={r.who} className="ym-msg" data-reply={r.who}>
              <Face p={p} />
              <div className={'ym-bub ' + r.state}><span className="tx">{r.text}</span>{r.cause ? <span className="ym-why" data-why>{r.cause.k === 'a' ? chipShort(theme, last.a) : cardName(theme, last.b)}</span> : null}</div>
            </div>
          )
        })}
        {busy && shown < 4 ? (
          <div className="ym-msg"><Face p={PEOPLE[shown]} /><div className="ym-bub"><span className="ym-dots" aria-label="입력 중"><i /><i /><i /></span></div></div>
        ) : null}
        {showX ? <CoachLine coach={coach} theme="light" /> : null}
      </div>
      <div className="ym-pick">
        <div className="ym-days" role="group" aria-label={theme.chipTitle} style={{ gridTemplateColumns: `repeat(${chipCols(theme)},1fr)` }}>
          {theme.chips.map((c) => (
            <button key={c.id} type="button" data-chip-id={c.id} aria-label={c.full} aria-pressed={sel.a === c.id}
              className={'ym-day' + (sel.a === c.id ? ' on' : '') + (lrn.chips.has(c.id) ? ' ym-bad' : '') + (lrn.chips.has(c.id) && coach.at('xmarks') ? ' onb-glow' : '')}
              disabled={busy} onClick={() => setSel((s) => ({ ...s, a: c.id }))}>
              {c.short}
              {lrn.chips.has(c.id) ? <span className="ym-x"><X size={12} strokeWidth={3.5} /></span> : null}
              {coach.at('pick') && sel.a === null && room.start.a === c.id ? <CoachFinger style={{ left: '50%', top: '55%' }} /> : null}
            </button>
          ))}
        </div>
        <div className="ym-menus" role="group" aria-label={theme.cardTitle}>
          {theme.cards.map((c) => (
            <Card key={c.id} card={c} on={sel.b === c.id} bad={lrn.cards.has(c.id)} glow={lrn.cards.has(c.id) && coach.at('xmarks')}
              finger={coach.at('pick') && !sel.b && room.start.b === c.id}
              disabled={busy} onPick={() => setSel((s) => ({ ...s, b: c.id }))} />
          ))}
        </div>
      </div>
      <div className="ym-bot">
        <button type="button" className={'ym-send' + (coach.at('send') && ready ? ' onb-glow' : '')} data-act="send" disabled={!ready || busy} onClick={send}>
          {coach.at('send') && ready ? <CoachFinger style={{ left: '50%', top: '55%' }} /> : null}
          <Send size={22} strokeWidth={2.5} />{ready ? `${chipName(theme, sel.a)} ${cardName(theme, sel.b)} 보내기` : `${theme.chipTitle} · ${theme.cardTitle} 고르기`}
        </button>
      </div>
    </main>
  )
}
