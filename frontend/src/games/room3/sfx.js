// 답 효과음 — WebAudio 로 그 자리에서 합성 (소리 파일 없음). 좋아는 높고 밝게, 글쎄는 중간, 안 돼는 낮게.
let ctx = null
const FREQ = { yes: [660, 880], meh: [520, 480], no: [300, 220] }

export function replySound(state, on = true) {
  if (!on) return
  try {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext
      if (!C) return
      ctx = new C()
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const [a, b] = FREQ[state] || FREQ.meh
    const t = ctx.currentTime
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
    g.connect(ctx.destination)
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(a, t)
    o.frequency.setValueAtTime(b, t + 0.09)
    o.connect(g)
    o.start(t)
    o.stop(t + 0.24)
  } catch { /* 소리 없음 */ }
}
