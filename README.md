# 💬 다들 언제 돼? - 단톡방 약속 잡기 퍼즐

> 네 친구의 숨은 사정을 읽고, 모두가 '좋아'를 누를 약속을 잡는다

**상태** · 보관된 프로젝트 (2026-11 웹게임 모음 「막간」에서 서비스 종료, 코드만 보관)

<br/>

## 🛠️ Tech Stack

### Frontend
![React](https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)

### Batch
![Python](https://img.shields.io/badge/Python_3.11-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Claude](https://img.shields.io/badge/Claude_Haiku-D97757?style=for-the-badge&logo=anthropic&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

<br/>

## 📌 프로젝트 개요

**다들 언제 돼?**는 네 친구가 모인 단톡방에서 날짜 · 장소 · 메뉴를 골라 약속을 제안하는 1~2분짜리 퍼즐 게임입니다.

친구마다 숨은 사정이 있고, 제안을 보내면 각자 한마디씩 답합니다. 그 한마디를 읽고 조합을 좁혀서 네 명 모두 '좋아'를 받으면 성공입니다.

### 핵심 기능
- 🧩 **방 검증 엔진** - 난이도별 정답 수 · 시작 제안 · 카드별 이유 · 한 줄 길이를 검사 (`engine.js validateRoom`)
- 📅 **주제 8개 · 방 24개** - 저녁 약속 · 주말 여행 · 집들이 등 주제마다 칩(날짜)과 카드(장소 · 메뉴)
- 💬 **친구 답장** - 조건마다 말투가 다른 한 줄 (ㅋ · ... · ! 규칙까지 검사)
- 🤖 **방 생성 배치** - 주제 안에서 새 방 뼈대를 만들고, LLM 은 대사만 채움. 실패한 줄은 템플릿으로 대체
- ✅ **JS ↔ Python 같은 규칙** - 배치 검증기가 화면 엔진과 한 글자까지 같은 결과를 내는지 스냅숏으로 비교

<br/>

## 🖼️ 스크린샷

<img src="docs/screenshot.png" width="300" alt="단톡방 제안 화면" />

<br/>

## 📂 프로젝트 구조

```
game_hub_room/
├── frontend/
│   ├── src/games/room3/      # 엔진 · 주제(themes.js) · 방(rooms.js) · 화면
│   ├── src/platform/         # 게임 공용 껍데기
│   ├── public/room/          # 사진 · 음악
│   └── tests/
├── case_batch/               # 방 생성 배치 (batch_app/games/room3.py)
├── contracts/case-contract/  # 배치 공용 계약 패키지
└── tools/                    # 사진 · 음악 생성, 배치용 스냅숏 내보내기
```

<br/>

## ⚙️ 실행 방법 (로컬)

```bash
cd frontend
npm ci
npm run dev        # http://localhost:5174
npm test
```

```bash
# 배치 시험 (LLM 호출 없음)
cd case_batch
pip install -r requirements-dev.txt
python -m pytest -q
```

방이나 주제를 고치면 `node tools/game_content/export_snapshots.mjs` 로 배치용 스냅숏을 다시 만듭니다.
