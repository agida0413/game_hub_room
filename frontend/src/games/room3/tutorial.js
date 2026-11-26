// 「다들 언제 돼?」 첫 방 안내 대본 - react 없음. 형식과 규칙: reports/tutorial_design.md 2-3 · 3-3
//   단계 0: 칩 하나 + 카드 하나 고르기(손가락 둘) / 단계 1: 보내기 / 단계 2: 첫 답이 온 뒤 엑스 표시를 읽는 법(이 게임의 핵심)
//   저장: onb.room 판 2 (공개 게임 · 계정 동기화 키). 이미 해 본 사람(첫 보내기 뒤)에게는 자동으로 안 띄운다
export const TUTORIAL = {
  game: 'room',
  version: 2,
  steps: [
    { id: 'pick', at: 'pick', line: '{a} 하나, {b} 하나', fallback: '하나씩 골라요', icon: 'Pointer', until: 'ready', when: 'play' },
    { id: 'send', at: 'send', line: '보내면 넷이 답해요', icon: 'Send', until: 'send', when: 'play' },
    { id: 'xmark', at: 'xmarks', line: '엑스 표시는 빼고 다시', icon: 'X', until: ['send', 'win', 'lose'] },
  ],
}
