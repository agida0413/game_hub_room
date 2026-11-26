// 「단톡방 약속 잡기」 주제 8개 — 주제마다 고를 축 두 개: 글자 칩(a) 하나 + 사진 카드(b) 하나
//   chips: { id: 숫자, short: 칩 글자(짧게), full: 문장 속 이름 }  (사진 없음)
//   cards: { id: 글자, name: 카드 이름, ic: lucide 아이콘 이름(사진이 없을 때 대신 보임), img: 사진 파일 이름(/room/img/<img>.webp) }
//   go: 좋아 한 줄의 끝말 ('{b} {go}ㅋㅋ') · 한 주제의 사진 카드는 모두 같은 은행(전부 m_menu_* 또는 전부 r_*)이라 사진 톤이 정답을 티 내지 않는다
const days = ['월', '화', '수', '목', '금', '토', '일'].map((d, i) => ({ id: i, short: d, full: `${d}요일` }))
const chips = (list) => list.map(([short, full], i) => ({ id: i, short, full: full || short }))

export const THEMES = [
  {
    id: 'dinner', title: '저녁 약속', chipTitle: '요일', cardTitle: '메뉴', go: '가자', cover: 'm_menu_pizza',
    chips: days,
    cards: [
      { id: 'noodle', name: '국수', ic: 'UtensilsCrossed', img: 'm_menu_noodle', tags: ['flour'] },
      { id: 'meat', name: '고기', ic: 'Beef', img: 'm_menu_meat' },
      { id: 'pizza', name: '피자', ic: 'Pizza', img: 'm_menu_pizza', tags: ['flour'] },
      { id: 'sushi', name: '초밥', ic: 'Fish', img: 'm_menu_sushi', tags: ['raw'] },
      { id: 'stew', name: '찌개', ic: 'Soup', img: 'm_menu_stew' },
      { id: 'salad', name: '샐러드', ic: 'Salad', img: 'm_menu_salad' },
    ],
  },
  {
    id: 'trip', title: '주말 여행', chipTitle: '날짜', cardTitle: '여행지', go: '가자', cover: 'r_sea',
    chips: chips([['1주', '첫째 주말'], ['2주', '둘째 주말'], ['3주', '셋째 주말'], ['4주', '넷째 주말'], ['5주', '마지막 주말']]),
    cards: [
      { id: 'sea', name: '바다', ic: 'Waves', img: 'r_sea', tags: ['wave', 'scary'] },
      { id: 'mountain', name: '산', ic: 'Mountain', img: 'r_mountain', tags: ['high', 'scary'] },
      { id: 'city', name: '도시', ic: 'Building2', img: 'r_city' },
      { id: 'island', name: '섬', ic: 'Palmtree', img: 'r_island', tags: ['wave', 'boat', 'scary'] },
      { id: 'valley', name: '계곡', ic: 'Droplets', img: 'r_valley', tags: ['current', 'scary'] },
      { id: 'spa', name: '온천', ic: 'Bath', img: 'r_spa' },
    ],
  },
  {
    id: 'gift', title: '선물 모으기', chipTitle: '예산', cardTitle: '선물', go: '사자', cover: 'r_flower',
    chips: chips([['1만', '1만 원'], ['2만', '2만 원'], ['3만', '3만 원'], ['5만', '5만 원'], ['7만', '7만 원'], ['10만', '10만 원']]),
    cards: [
      { id: 'flower', name: '꽃다발', ic: 'Flower2', img: 'r_flower', tags: ['grow', 'wilt'] },
      { id: 'cake', name: '케이크', ic: 'Cake', img: 'r_cake', tags: ['eaten'] },
      { id: 'book', name: '책', ic: 'BookOpen', img: 'r_book' },
      { id: 'mug', name: '머그컵', ic: 'Coffee', img: 'r_mug' },
      { id: 'plant', name: '화분', ic: 'Sprout', img: 'r_plant', tags: ['grow'] },
      { id: 'scarf', name: '목도리', ic: 'Shirt', img: 'r_scarf', tags: ['common'] },
    ],
  },
  {
    id: 'movie', title: '영화 보기', chipTitle: '시간대', cardTitle: '장르', go: '보자', cover: 'r_space',
    chips: chips([['아침'], ['점심'], ['오후'], ['저녁'], ['밤'], ['심야']]),
    cards: [
      { id: 'comedy', name: '코미디', ic: 'Laugh', img: 'r_comedy' },
      { id: 'horror', name: '공포', ic: 'Ghost', img: 'r_horror', tags: ['scary'] },
      { id: 'drama', name: '감동', ic: 'Drama', img: 'r_drama', tags: ['sad'] },
      { id: 'action', name: '액션', ic: 'Swords', img: 'r_action', tags: ['loud'] },
      { id: 'space', name: '우주', ic: 'Rocket', img: 'r_space' },
      { id: 'anime', name: '만화', ic: 'Tv', img: 'r_anime' },
    ],
  },
  {
    id: 'sport', title: '같이 운동', chipTitle: '요일', cardTitle: '종목', go: '하자', cover: 'r_hike',
    chips: days,
    cards: [
      { id: 'run', name: '달리기', ic: 'Footprints', img: 'r_run', tags: ['breathless', 'dust'] },
      { id: 'bike', name: '자전거', ic: 'Bike', img: 'r_bike', tags: ['dust'] },
      { id: 'swim', name: '수영', ic: 'Waves', img: 'r_swim', tags: ['solo', 'hair'] },
      { id: 'hike', name: '등산', ic: 'Mountain', img: 'r_hike', tags: ['breathless'] },
      { id: 'shuttle', name: '배드민턴', ic: 'Feather', img: 'r_badminton' },
      { id: 'yoga', name: '요가', ic: 'PersonStanding', img: 'r_yoga' },
    ],
  },
  {
    id: 'house', title: '집들이 날', chipTitle: '날짜', cardTitle: '준비', go: '하자', cover: 'r_boardgame',
    chips: chips([['이번 금'], ['이번 토'], ['이번 일'], ['다음 금'], ['다음 토'], ['다음 일']]),
    cards: [
      { id: 'boardgame', name: '보드게임', ic: 'Dices', img: 'r_boardgame' },
      { id: 'chicken', name: '치킨', ic: 'Drumstick', img: 'r_chicken', tags: ['eatonly', 'common'] },
      { id: 'projector', name: '영화 상영', ic: 'Projector', img: 'r_projector' },
      { id: 'karaoke', name: '노래 대결', ic: 'Mic', img: 'r_karaoke', tags: ['loud', 'neighbor'] },
      { id: 'cooking', name: '직접 요리', ic: 'CookingPot', img: 'r_cooking' },
      { id: 'dessert', name: '디저트', ic: 'IceCreamCone', img: 'r_dessert', tags: ['eatonly'] },
    ],
  },
  {
    id: 'alumni', title: '동창 모임', chipTitle: '시간', cardTitle: '장소', go: '가자', cover: 'r_hanok',
    chips: chips([['12시', '낮 12시'], ['2시', '오후 2시'], ['4시', '오후 4시'], ['6시', '저녁 6시'], ['8시', '밤 8시']]),
    cards: [
      { id: 'cafe', name: '카페', ic: 'Coffee', img: 'r_cafe', tags: ['sitting', 'common'] },
      { id: 'hanok', name: '한옥 마을', ic: 'Landmark', img: 'r_hanok', tags: ['sightsee'] },
      { id: 'park', name: '공원', ic: 'TreePine', img: 'r_park', tags: ['mosquito', 'common'] },
      { id: 'bowling', name: '볼링장', ic: 'Target', img: 'r_bowling', tags: ['loud', 'shoulder'] },
      { id: 'rooftop', name: '옥상 정원', ic: 'Sunset', img: 'r_rooftop', tags: ['high', 'scary'] },
      { id: 'boardcafe', name: '보드 카페', ic: 'Dices', img: 'r_boardgame', tags: ['loud', 'common'] },
    ],
  },
  {
    id: 'pet', title: '반려동물 산책', chipTitle: '시간', cardTitle: '장소', go: '가자', cover: 'r_forest',
    chips: chips([['새벽'], ['아침'], ['점심'], ['오후'], ['저녁'], ['밤']]),
    cards: [
      { id: 'park', name: '공원', ic: 'Trees', img: 'r_park', tags: ['mosquito', 'common'] },
      { id: 'river', name: '강변', ic: 'Waves', img: 'r_river', tags: ['mosquito', 'current', 'scary'] },
      { id: 'forest', name: '숲길', ic: 'TreePine', img: 'r_forest', tags: ['mosquito', 'creepy'] },
      { id: 'beach', name: '바닷가', ic: 'Shell', img: 'r_sea', tags: ['wave', 'sand', 'fur', 'scary'] },
      { id: 'field', name: '운동장', ic: 'Goal', img: 'r_field', tags: ['mosquito', 'dust'] },
      { id: 'alley', name: '골목', ic: 'Route', img: 'r_alley' },
    ],
  },
]
export const THEME_BY_ID = Object.fromEntries(THEMES.map((t) => [t.id, t]))
export const LEVELS = ['쉬움', '보통', '어려움']
