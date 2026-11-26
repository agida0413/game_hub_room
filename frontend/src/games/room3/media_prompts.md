# 단톡방 「약속 잡기」 정식판 미디어 목록 (새 사진 39장 · 상한 42장)

공통 조건 (모든 사진): 4:3 가로, 가운데에 카드 이름이 한눈에 보이는 사물 · 장면, 밝고 따뜻한 낮 톤, 부드러운 자연광, photorealistic, sharp, high quality,
사람 얼굴 없음, 글자 · 로고 · 상표 · 간판 · 워터마크 없음 (no text, no letters, no logos, no brand names, no signage, no watermark, no faces).
저장 형식 webp, 경로는 frontend/public/room/img/r_<이름>.webp. 파일만 넣으면 자동으로 사진이 바뀐다 (없으면 단색 카드 + 아이콘이 보인다).
한 방의 사진 카드는 모두 같은 은행(전부 새 사진 r_*, 저녁 약속만 전부 기존 m_menu_*)이라 사진 톤이 정답을 티 내지 않는다. 같은 구도 · 같은 밝기로 맞춰 주세요.

재사용하는 기존 사진 (새로 만들지 않음): 저녁 약속 카드 6장 frontend/public/room/img/m_menu_noodle · meat · pizza · sushi · stew · salad.webp,
앱 표지 m_cover.webp, 성사 장면 m_win.webp, 친구 얼굴 m_face_ga · da · ra · sa.webp. 음악은 m_day.mp3 · m_ok.mp3 그대로.
주제 표지는 새로 만들지 않고 그 주제의 대표 카드 사진을 쓴다 (themes.js 의 cover).

## 사진 (frontend/public/room/img/)

공통 문구 (아래 프롬프트 끝에 모두 붙인다): ", bright warm daylight, soft natural light, cheerful everyday mood, no people, no faces, no text, no logos, no signage, photorealistic, sharp, 4:3"

| 경로 | 영어 프롬프트 | 쓰이는 주제 · 카드 |
|---|---|---|
| frontend/public/room/img/r_sea.webp | Wide calm blue sea with gentle white waves on a sandy beach, clear sky | 주말 여행 바다 · 반려동물 산책 바닷가 |
| frontend/public/room/img/r_mountain.webp | Green mountain ridge with a winding hiking trail and wildflowers | 주말 여행 산 |
| frontend/public/room/img/r_city.webp | Sunny modern city skyline with tall plain glass buildings and a wide street, no signs | 주말 여행 도시 |
| frontend/public/room/img/r_island.webp | Small green island with white sand and turquoise water seen from a boat deck railing | 주말 여행 섬 |
| frontend/public/room/img/r_valley.webp | Clear mountain stream running over smooth rocks in a green valley | 주말 여행 계곡 |
| frontend/public/room/img/r_spa.webp | Outdoor stone hot spring pool with soft steam among green trees, wooden bucket on the edge | 주말 여행 온천 |
| frontend/public/room/img/r_flower.webp | Colorful bouquet of mixed spring flowers wrapped in plain kraft paper on a light table | 선물 모으기 꽃다발 |
| frontend/public/room/img/r_cake.webp | Small whole strawberry cream cake on a white plate with a single candle, plain table | 선물 모으기 케이크 |
| frontend/public/room/img/r_book.webp | A neat stack of three plain-cover hardback books with a bookmark ribbon on a wooden table | 선물 모으기 책 |
| frontend/public/room/img/r_mug.webp | Pastel ceramic mug with steam on a wooden tray beside a small plant, plain mug without print | 선물 모으기 머그컵 |
| frontend/public/room/img/r_plant.webp | Small green potted plant in a terracotta pot on a bright windowsill | 선물 모으기 화분 |
| frontend/public/room/img/r_scarf.webp | Soft folded knit scarf in warm red and cream stripes on a light wooden surface | 선물 모으기 목도리 |
| frontend/public/room/img/r_comedy.webp | A bowl of popcorn spilling over with colorful confetti and party streamers on a bright table | 영화 보기 코미디 |
| frontend/public/room/img/r_horror.webp | Dim empty old hallway with a flickering lamp and a long shadow, eerie but not gory | 영화 보기 공포 |
| frontend/public/room/img/r_drama.webp | Rain on a window with a single paper tissue box and a warm lamp glow, tender melancholic mood | 영화 보기 감동 |
| frontend/public/room/img/r_action.webp | A sports car speeding on an empty desert road with dust trail, dramatic sky | 영화 보기 액션 |
| frontend/public/room/img/r_space.webp | A small rocket launching beside a bright ringed planet and stars, illustrated cinematic photo look | 영화 보기 우주 |
| frontend/public/room/img/r_anime.webp | Colorful hand-drawn style sky with floating paper lanterns over a quiet village, painted animation look | 영화 보기 만화 |
| frontend/public/room/img/r_run.webp | Running shoes on a park track with morning light, shoelaces untied, track lanes | 같이 운동 달리기 |
| frontend/public/room/img/r_bike.webp | A plain city bicycle leaning on a railing along a riverside bike path | 같이 운동 자전거 |
| frontend/public/room/img/r_swim.webp | Bright clear swimming pool with lane ropes and sunlight ripples, no people | 같이 운동 수영 |
| frontend/public/room/img/r_hike.webp | Hiking boots and a trekking pole on a rocky mountain trail with a wide view | 같이 운동 등산 |
| frontend/public/room/img/r_badminton.webp | Two badminton rackets and a shuttlecock on a clean indoor court floor | 같이 운동 배드민턴 |
| frontend/public/room/img/r_yoga.webp | Rolled yoga mat with a small towel and water bottle on a bright wooden floor near a window | 같이 운동 요가 |
| frontend/public/room/img/r_boardgame.webp | A colorful board game laid on a living room table with dice and wooden pieces | 집들이 날 보드게임 · 동창 모임 보드 카페 |
| frontend/public/room/img/r_chicken.webp | A plain paper-free tray of crispy golden fried chicken pieces with a dipping sauce bowl | 집들이 날 치킨 |
| frontend/public/room/img/r_projector.webp | A small projector casting a bright blank beam onto a white living room wall, cozy cushions | 집들이 날 영화 상영 |
| frontend/public/room/img/r_karaoke.webp | A microphone on a cushion beside a speaker in a cozy living room, no screen text | 집들이 날 노래 대결 |
| frontend/public/room/img/r_cooking.webp | A pot and chopped vegetables on a tidy bright kitchen counter, steam rising | 집들이 날 직접 요리 |
| frontend/public/room/img/r_dessert.webp | A plate of assorted macarons and small fruit tarts on a light table | 집들이 날 디저트 |
| frontend/public/room/img/r_cafe.webp | A bright cafe table by a window with two plain cups and a small plant | 동창 모임 카페 |
| frontend/public/room/img/r_hanok.webp | A traditional Korean tiled-roof house village lane in clear daylight, wooden doors and stone walls, no signs | 동창 모임 한옥 마을 |
| frontend/public/room/img/r_park.webp | A sunny green park with a winding path, benches and tall trees | 동창 모임 공원 · 반려동물 산책 공원 |
| frontend/public/room/img/r_bowling.webp | A bowling lane with a bright ball rolling toward plain white pins, no screens or signs | 동창 모임 볼링장 |
| frontend/public/room/img/r_rooftop.webp | A rooftop garden with wooden decks, string lights unlit and potted plants, blue sky | 동창 모임 옥상 정원 |
| frontend/public/room/img/r_river.webp | A calm riverside walking path with grass and a wide river under a clear sky | 반려동물 산책 강변 |
| frontend/public/room/img/r_forest.webp | A soft dirt forest trail with sunlight through green leaves | 반려동물 산책 숲길 |
| frontend/public/room/img/r_field.webp | An empty school-style sports field with green grass and white lane lines under blue sky, no goals text | 반려동물 산책 운동장 |
| frontend/public/room/img/r_alley.webp | A quiet tidy neighborhood alley with low houses, potted plants and warm sunlight, no signs | 반려동물 산책 골목 |

사진 수: 6(여행) + 6(선물) + 6(영화) + 6(운동) + 6(집들이) + 5(동창: boardgame 는 집들이와 공유) + 4(산책: park · sea 는 공유) = 39장.
