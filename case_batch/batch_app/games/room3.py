"""
다들 언제 돼? — 새 방(네 친구의 숨은 조건) 생성기

  형식: frontend/src/games/room3/ROOM_FORMAT.md — '판정(좋아 · 글쎄 · 안 돼)은 늘 engine.js 가 정한다. AI 는 글만 바꾼다'
  검증기: engine.js 의 validateRoom · solutions · worstTurns 를 그대로 옮긴 것 (validate_room)
          tests/test_games_sync.py 가 JS 엔진이 낸 결과(스냅숏 72개)와 한 글자까지 같은지 확인한다
          + 말투 규칙(tests/room3.test.mjs) + 금지 기호 · 실존 이름 · 금지 주제 + 배치 법적 검토 금칙어
  CPU   : 방의 뼈대(누가 어떤 칩 · 카드를 싫어하는지 · 시작 제안)를 날짜 씨앗으로 찾는다 — 난이도별 정답 수 · 최소 제안 수 2~4(쉬움) · 2~5(보통 · 어려움)
  AI   : 조건마다 이유 한 줄(인물 말투) · 방 제목 — Claude Haiku, 한 건 300원 상한.
          AI 가 없거나(GAME_LLM=none) 줄이 규칙에 안 맞으면 그 줄만 미리 쓴 말투 틀로 채운다 (비용 0)
  주제  : 기존 주제 8개 안에서만 (카드 사진이 이미 있음 — 새 그림 없음). 주제 · 난이도는 날짜로 돌아가며
  저장  : game_contents (game='room3', kind='room', status=draft)
"""
import json
import logging
import os
import random
import re
import zlib
from itertools import product
from pathlib import Path
from typing import Dict, List, Optional

from batch_app.games.base import GameContext, GameGenerator, GameResult
from batch_app.games.llm import LLMError, parse_json_object

logger = logging.getLogger(__name__)
DATA = Path(__file__).resolve().parent / "data"
PERSON_IDS = ("ga", "da", "ra", "sa")
PEOPLE = {"ga": ("가온", "반말 · ㅋㅋ · 짧게"), "da": ("다솜", "존댓말 · 마침표로 끝"),
          "ra": ("라온", "말줄임표 ... · ㅠㅠ · 소심"), "sa": ("새봄", "느낌표 ! · 물결 ~ · 활발")}
RANK = {"yes": 0, "meh": 1, "no": 2}
LEVELS = ("쉬움", "보통", "어려움")
MAX_TRIES = 5   # engine.js MAX_TRIES — 한 판 제안 횟수
MAX_TOKENS = 1500

# tests/room3.test.mjs 의 금지 기호 · 실존 이름 · 금지 주제 (test_games_sync 가 원본과 비교)
SYMBOL = re.compile("[←-↑↓-⇿⌀-⏿■-➿⤀-⥿⬀-⯿️‍＋]|[\U0001F000-\U0001FAFF]")
REAL = re.compile("카카오|라인|텔레그램|왓츠앱|위챗|슬랙|디스코드|인스타|페이스북|트위터|유튜브|넷플릭스|스타벅스|맥도날드|버거킹|롯데|삼성|애플|구글|나이키|아디다스|서울|부산|제주|강릉|속초|경주|전주|홍대|강남|이순신|세종대왕")
BAD = re.compile("소주|맥주|막걸리|와인|술자리|건배|원샷|다이어트|살 ?빼|뚱뚱|못생|혐오|정치|대통령|교회|절에|기도하|종교")


def themes() -> List[dict]:
    """기존 주제 (tools/game_content/export_snapshots.mjs 가 만든 스냅숏)"""
    return json.loads((DATA / "room3_themes.json").read_text(encoding="utf-8"))


def theme_by_id() -> Dict[str, dict]:
    return {t["id"]: t for t in themes()}


# ----------------------------------------------------------------------------- 엔진 (engine.js 그대로)
def _hit(c: dict, p: dict) -> bool:
    return p["a"] in c["ids"] if c["k"] == "a" else p["b"] in c["ids"]


def judge(room: dict, who: str, p: dict) -> tuple:
    best = None
    for c in room["people"].get(who) or []:
        if not _hit(c, p):
            continue
        if best is None or RANK[c["s"]] > RANK[best["s"]]:
            best = c
    return (best["s"], best) if best else ("yes", None)


def reason_texts(cond: dict) -> List[str]:
    """조건의 이유 글 모두 — 여러 카드에 걸린 조건은 t 가 { 카드 id: 글 } (engine.js reasonTexts)"""
    t = cond.get("t")
    return [t] if isinstance(t, str) else list((t or {}).values())


def is_solution(room: dict, p: dict) -> bool:
    return all(judge(room, w, p)[0] == "yes" for w in PERSON_IDS)


def solutions(room: dict, theme: dict) -> List[dict]:
    return [{"a": c["id"], "b": d["id"]} for c in theme["chips"] for d in theme["cards"]
            if is_solution(room, {"a": c["id"], "b": d["id"]})]


def worst_turns(room: dict, theme: dict) -> int:
    """길 잃지 않는 풀이(답에서 나온 나쁜 칩 · 카드를 빼고 아무거나)의 가장 나쁜 제안 수"""
    card_idx = {c["id"]: i for i, c in enumerate(theme["cards"])}
    memo: Dict[int, int] = {}

    def after(p, ed, em):
        for w in PERSON_IDS:
            _, cond = judge(room, w, p)
            if not cond:
                continue
            if cond["k"] == "a":
                for d in cond["ids"]:
                    ed |= 1 << d
            else:
                for m in cond["ids"]:
                    em |= 1 << card_idx.get(m, 31)
        return ed, em

    def turns(p, ed, em):
        if is_solution(room, p):
            return 1
        x, y = after(p, ed, em)
        return 1 + f(x, y)

    def f(ed, em):
        k = ed * 256 + em
        if k in memo:
            return memo[k]
        w = 0
        for c in theme["chips"]:
            if (ed >> c["id"]) & 1:
                continue
            for i, d in enumerate(theme["cards"]):
                if not (em >> i) & 1:
                    w = max(w, turns({"a": c["id"], "b": d["id"]}, ed, em))
        memo[k] = w
        return w

    return turns({"a": room["start"]["a"], "b": room["start"]["b"]}, 0, 0)


def validate_room(room: dict, theme: Optional[dict] = None) -> dict:
    """engine.js validateRoom 과 같은 결과 {ok, errs, solutions, worst} (오류 문장까지 같다)"""
    theme = theme or theme_by_id().get(room.get("theme"))
    if not theme:
        return {"ok": False, "errs": ["주제 없음"], "solutions": 0, "worst": 0}
    errs: List[str] = []
    sol = solutions(room, theme)
    if len(sol) < 1:
        errs.append("정답 조합이 없음")
    if is_solution(room, room["start"]):
        errs.append("시작 제안이 정답")
    worst = worst_turns(room, theme)
    # 쉬움은 한 번 여유(2~4) · 보통 · 어려움은 다섯 번째에 끝나도 된다(2~5) — engine.js worstCap 과 같다 (11/24 난이도 1.5배)
    worst_cap = 4 if room.get("level") == 0 else MAX_TRIES
    if worst < 2 or worst > worst_cap:
        errs.append(f"최소 제안 수 {worst} (2~{worst_cap} 아님)")
    lv = room.get("level")
    if lv == 0 and not 6 <= len(sol) <= 10:
        errs.append("쉬움은 정답 6~10개")
    if lv == 1 and not 2 <= len(sol) <= 3:
        errs.append("보통은 정답 2~3개")
    if lv == 2 and len(sol) != 1:
        errs.append("어려움은 정답 딱 1개")
    chip_ids = {c["id"] for c in theme["chips"]}
    card_ids = {c["id"] for c in theme["cards"]}
    for pid in PERSON_IDS:
        cs = room["people"].get(pid) or []
        if not cs:
            errs.append(f"{pid} 조건 없음")
        for c in cs:
            ts = reason_texts(c)
            if not ts or any(not x or len(x) > 30 for x in ts):
                errs.append(f"{pid} 한 줄 길이")
            t = c.get("t")
            if not isinstance(t, str) and (c["k"] != "b" or len(c["ids"]) != len(t or {}) or not all(i in (t or {}) for i in c["ids"])):
                errs.append(f"{pid} 카드별 이유가 카드와 안 맞음")
            if isinstance(t, str) and c["k"] == "b" and len(c["ids"]) > 1:
                errs.append(f"{pid} 여러 카드는 카드별 이유")
            pool = chip_ids if c["k"] == "a" else card_ids
            if not all(i in pool for i in c["ids"]):
                errs.append(f"{pid} 없는 칩 · 카드")
            if len(c["ids"]) >= (len(theme["chips"]) if c["k"] == "a" else len(theme["cards"])):
                errs.append(f"{pid} 조건이 전부")
    return {"ok": not errs, "errs": errs, "solutions": len(sol), "worst": worst}


def tone_errors(who: str, t: str) -> List[str]:
    """인물 말투 (tests/room3.test.mjs '말투 구분')"""
    e = []
    if who == "ga" and ("ㅋ" not in t or re.search("ㅠ|~", t)):
        e.append("가온은 반말 · ㅋㅋ (ㅠ · ~ 없이)")
    if who == "da" and (not t.endswith(".") or re.search("ㅋ|!", t)):
        e.append("다솜은 존댓말 · 마침표로 끝 (ㅋ · ! 없이)")
    if who == "ra" and "..." not in t:
        e.append("라온은 말줄임표 ...")
    if who == "sa" and "!" not in t:
        e.append("새봄은 느낌표 !")
    return e


def _name_re(n: str):
    """lint.js nameRe — 한 글자 이름은 앞뒤를 본다"""
    if len(n) >= 2:
        return re.compile(n.replace(" ", " ?"))
    return re.compile(f"(^|[^가-힣]){n}(은|는|이|가|도|을|를|이랑|과|와|\\s|$)")


def lint_reason(theme: dict, cond: dict, t: str, by_card: dict, card_id: Optional[str] = None) -> List[str]:
    """엉뚱한 답 검사 (lint.js 중 생성물에 꼭 필요한 것: other · cardinchip).
    b 조건의 이유가 같은 주제의 다른 카드 이름을 말하면 안 되고, a(칩) 조건의 이유에는 카드 이름이 없어야 한다.
    옮기지 않은 것: kw(낱말-카드 표, 손으로 쓴 방 전용) · chipword(요일) · shape 중 말투(tone_errors 가 이미 본다)"""
    out = []
    if cond["k"] == "a":
        for n in by_card.values():
            if _name_re(n).search(t):
                out.append(f"칩 조건 이유에 카드 이름 '{n}'")
        return out
    ids = cond["ids"]
    own = None
    if isinstance(cond.get("t"), dict):
        own = next((i for i, x in cond["t"].items() if x == t), None)
    for cid, n in by_card.items():
        # '보드 카페' 안의 '카페' 처럼 더 긴 카드 이름에 들어 있는 낱말은 그 긴 이름으로 본다
        rest = t
        for d, dn in by_card.items():
            if d != cid and n in dn:
                rest = rest.replace(dn, " ")
        if cid != own and cid not in (ids if own is None else ()) and _name_re(n).search(rest):
            out.append(f"이유가 다른 카드 '{n}' 를 말함")
    return out


def check_room(room: dict, theme: dict) -> List[str]:
    """새 방 전체 검사 — 엔진 검증 + 말투 + 금지 기호 · 실존 이름 · 금지 주제 + 법적 검토 금칙어"""
    v = validate_room(room, theme)
    errs = list(v["errs"])
    texts = [room.get("title") or ""]
    if not 2 <= len(room.get("title") or "") <= 12:
        errs.append("방 제목은 2~12자")
    by_card = {c["id"]: c["name"] for c in theme["cards"]}
    for pid in PERSON_IDS:
        for c in room["people"].get(pid) or []:
            ts = reason_texts(c)
            if not isinstance(c.get("t"), str) and len(set(ts)) != len(ts):
                errs.append(f"{pid} 카드별 이유가 서로 같음: {' / '.join(ts)}")          # lint.js dup
            for t in ts:
                texts.append(t)
                errs += [f"{pid} '{t}': {m}" for m in tone_errors(pid, t)]
                errs += [f"{pid} '{t}': {m}" for m in lint_reason(theme, c, t, by_card)]
    for t in texts:
        if SYMBOL.search(t):
            errs.append(f"금지 기호: {t}")
        if REAL.search(t):
            errs.append(f"실존 이름: {t}")
        if BAD.search(t):
            errs.append(f"금지 주제: {t}")
    from batch_app.legal import scan_terms
    blocks, regions = scan_terms({"texts": texts})
    errs += [f"법적 검토: {cat} '{term}'" for cat, term, _ in blocks]
    errs += [f"법적 검토: 실존 지명 의심 '{w}'" for w, _ in regions]
    return list(dict.fromkeys(errs))


# ----------------------------------------------------------------------------- 뼈대 찾기 (CPU)
def build_skeleton(theme: dict, level: int, seed: int, tries: int = 6000) -> Optional[dict]:
    """난이도에 맞는 조건 묶음 + 시작 제안 — 줄(t)은 자리표시 '…' (validate 는 길이만 본다)"""
    rnd = random.Random(seed)
    chips = [c["id"] for c in theme["chips"]]
    cards = [c["id"] for c in theme["cards"]]
    for _ in range(tries):
        people = {}
        for who in PERSON_IDS:
            n = 1 if level == 0 else rnd.choice((1, 1, 2)) if level == 1 else rnd.choice((1, 2, 2))
            conds, kinds = [], rnd.sample(("a", "b"), 2)
            for j in range(n):
                k = kinds[j % 2]
                pool = chips if k == "a" else cards
                hi = max(1, len(pool) // 2 - (1 if level == 0 else 0))
                size = rnd.randint(1, hi)
                pick = set(rnd.sample(pool, size))
                ids = [x for x in pool if x in pick]          # 주제 순서대로 (손으로 쓴 방과 같은 모양)
                s = "no" if rnd.random() < 0.7 else "meh"
                t = {i: "…" for i in ids} if k == "b" and len(ids) > 1 else "…"      # 여러 카드는 카드별 이유
                conds.append({"k": k, "ids": ids, "s": s, "t": t})
            people[who] = conds
        room = {"theme": theme["id"], "level": level, "start": {"a": chips[0], "b": cards[0]}, "people": people}
        sols = solutions(room, theme)
        if (level == 0 and not 6 <= len(sols) <= 10) or (level == 1 and not 2 <= len(sols) <= 3) or (level == 2 and len(sols) != 1):
            continue
        fails = [{"a": a, "b": b} for a, b in product(chips, cards) if not is_solution(room, {"a": a, "b": b})]
        rnd.shuffle(fails)
        for p in fails[:8]:
            room["start"] = p
            if validate_room(room, theme)["ok"]:
                return room
    return None


def _josa(word: str, a: str, b: str) -> str:
    ch = word[-1] if word else ""
    has = "가" <= ch <= "힣" and (ord(ch) - 0xAC00) % 28 != 0
    return a if has else b


def names_of(theme: dict, cond: dict) -> List[str]:
    if cond["k"] == "a":
        by = {c["id"]: c for c in theme["chips"]}
        return [by[i]["short"] for i in cond["ids"] if i in by]
    by = {c["id"]: c for c in theme["cards"]}
    return [by[i]["name"] for i in cond["ids"] if i in by]


def _tpl(who: str, names: List[str], s: str):
    x = ", ".join(names)
    if len(x) > 12:
        x = f"{names[0]} 쪽"
    topic = x + _josa(x, "은", "는")
    no = s == "no"
    line = {
        "ga": f"{topic} {'안 됨ㅋㅋ' if no else '좀 애매함ㅋㅋ'}",
        "da": f"{topic} {'어려워요.' if no else '조금 망설여져요.'}",
        "ra": f"{topic}... {'힘들어 ㅠㅠ' if no else '좀 그래 ㅠㅠ'}",
        "sa": f"{topic} {'패스~!!' if no else '글쎄~!'}",
    }[who]
    return line if len(line) <= 30 else {"ga": "그건 안 됨ㅋㅋ", "da": "그건 어려워요.", "ra": "그건... 힘들어 ㅠㅠ",
                                         "sa": "그건 패스~!!"}[who]


def template_line(theme: dict, who: str, cond: dict):
    """AI 없이 쓰는 이유 — 인물 말투 규칙을 늘 지킨다 (30자 이하).
    여러 카드에 걸린 b 조건은 { 카드 id: 글 } — 카드마다 자기 이름만 말한다 (engine.js reasonOf)"""
    if cond["k"] == "b" and len(cond["ids"]) > 1:
        by = {c["id"]: c["name"] for c in theme["cards"]}
        return {i: _tpl(who, [by[i]], cond["s"]) for i in cond["ids"]}
    return _tpl(who, names_of(theme, cond), cond["s"])


TITLES = ("번개 모임", "다시 모이자", "이번엔 꼭", "오랜만에", "주말 작전", "한 번 더")

SYSTEM = """당신은 한국어 단체방 약속 잡기 게임 '다들 언제 돼?' 의 대사 작가입니다. 네 친구가 왜 그 날 · 그것이 안 되는지
이유를 한 줄씩 씁니다. 판정(안 돼 · 글쎄)은 이미 정해져 있으니 바꾸지 말고, 이유와 말투만 씁니다.

인물 말투 (반드시 지킬 것)
- ga 가온: 반말, 'ㅋㅋ' 를 넣는다. 'ㅠ' 와 '~' 는 쓰지 않는다. 짧게. (예: 평일은 야근이라 안 됨ㅋㅋ)
- da 다솜: 존댓말, 마침표 '.' 로 끝낸다. 'ㅋ' 와 '!' 는 쓰지 않는다. (예: 고기는 요즘 안 먹어요.)
- ra 라온: 소심, 말줄임표 '...' 를 꼭 넣고 'ㅠㅠ' 를 붙인다. (예: 높은 데는... 무서워... ㅠㅠ)
- sa 새봄: 활발, 느낌표 '!' 를 꼭 넣고 물결 '~' 를 즐겨 쓴다. (예: 가만히 있는 건 싫어~!)
규칙
- 한 줄은 30자 이하. 그 줄의 칩 · 카드 이름이 왜 안 되는지 그럴듯한 생활 이유 (일정 · 입맛 · 무서움 · 귀찮음 …).
- 안 돼(no)는 분명한 거절, 글쎄(meh)는 망설임.
- 금지: 실존 메신저 · 상호 · 상표 · 지명 · 인물, 술 · 다이어트 강요, 외모 비하, 혐오, 정치, 종교, 이모지 · 기호 문자.
- 방 제목(title)은 2~12자, 모임 이름처럼.
출력: {"title": "방 제목", "lines": {"슬롯 key": "한 줄", …}} — 모든 슬롯 key 를 빠짐없이."""


def slots_of(room: dict, theme: dict) -> List[dict]:
    out = []
    for who in PERSON_IDS:
        for j, c in enumerate(room["people"][who]):
            base = {"who": who, "name": PEOPLE[who][0], "about": theme["chipTitle"] if c["k"] == "a" else theme["cardTitle"],
                    "verdict": "안 돼" if c["s"] == "no" else "글쎄"}
            if c["k"] == "b" and len(c["ids"]) > 1:      # 여러 카드: 카드마다 슬롯 하나 — 그 카드 이름만 말하게
                by = {x["id"]: x["name"] for x in theme["cards"]}
                for i in c["ids"]:
                    out.append({"key": f"{who}-{j}-{i}", **base, "names": [by[i]]})
            else:
                out.append({"key": f"{who}-{j}", **base, "names": names_of(theme, c)})
    return out


def build_prompt(room: dict, theme: dict) -> str:
    return (f"주제: {theme['title']} (고르는 것: {theme['chipTitle']} 하나 + {theme['cardTitle']} 하나) · 난이도 {LEVELS[room['level']]}\n"
            f"SLOTS={json.dumps(slots_of(room, theme), ensure_ascii=False)}\n"
            "슬롯마다 그 인물이 그 이름들에 대해 하는 한 줄을 쓰세요.")


class Room3Game(GameGenerator):
    name = "room3"

    @property
    def store_id(self) -> str:
        """저장소 game 값 — 기본 옛 이름 room3. deploy/migrations_pending 2번(game_contents · game_batch_runs 의 room3 -> room)을
        운영 DB 에 적용한 뒤에만 batch-config ROOM_STORE_GAME=room 으로 켠다 (적용 전에 켜면 이미 만든 방 id 와 겹침 검사가 비어 보인다)"""
        v = os.environ.get("ROOM_STORE_GAME", "room3").strip()
        return v if v in ("room3", "room") else "room3"
    title = "다들 언제 돼?"
    kind = "room"
    ai = "조건 이유 한 줄 · 방 제목 (뼈대 · 정답 · 난이도는 CPU 엔진) — Claude Haiku, 한 건 300원 상한 · 없으면 말투 틀"
    default_count = 1
    default_max_krw = 1000
    default_every_days = 1

    def pick(self, ctx: GameContext, n: int) -> tuple:
        """주제 x 난이도를 날짜로 돌아가며 — 24일이면 한 바퀴"""
        ts = themes()
        i = ctx.day.toordinal() * 7 + n
        return ts[i % len(ts)], (i // len(ts)) % 3

    def validate_item(self, content: dict, taken_ids=frozenset()) -> List[str]:
        theme = theme_by_id().get(content.get("theme"))
        if not theme:
            return [f"없는 주제: {content.get('theme')}"]
        errs = check_room(content, theme)
        if content.get("id") in taken_ids:
            errs.append(f"id '{content.get('id')}' 가 이미 있음")
        return errs

    async def run(self, ctx: GameContext) -> GameResult:
        made, failures = [], []
        for n in range(self.count(ctx)):
            if ctx.time_left() < 30:
                break
            theme, level = self.pick(ctx, n)
            taken = await ctx.store.ids(self.store_id)
            item_id = next(f"g{ctx.day:%y%m%d}{theme['id']}{level}{s}" for s in ("", "b", "c", "d", "e", "f", "g")
                           if f"g{ctx.day:%y%m%d}{theme['id']}{level}{s}" not in taken)
            seed = zlib.crc32(item_id.encode())
            room = build_skeleton(theme, level, seed)
            if room is None:
                failures.append({"id": item_id, "error": "뼈대를 찾지 못함"})
                continue
            room = {"id": item_id, "theme": theme["id"], "level": level, "title": "", **{k: room[k] for k in ("start", "people")}}
            ctx.budget.begin_item()
            source = await self._write_lines(ctx, room, theme)
            errs = self.validate_item(room, taken)
            if errs:
                failures.append({"id": item_id, "errors": errs[:10]})
                continue
            v = validate_room(room, theme)
            meta = {"model": getattr(ctx.llm, "model", None), "llm": getattr(ctx.llm, "name", "none"), "lines": source,
                    "solutions": v["solutions"], "worst": v["worst"], "usd": round(ctx.budget.item_spent, 6),
                    "day": ctx.day.isoformat(), "trigger": ctx.trigger}
            await ctx.store.save(self.store_id, item_id, self.kind, room, status="draft", generator=meta,
                                 note=f"자동 생성 — 검수 대기 ({theme['title']} · {LEVELS[level]})")
            made.append(item_id)
            ctx.made.append(item_id)
        detail = {"failures": failures} if failures else {}
        if made:
            return GameResult("succeeded", "generated_for_review", made, detail)
        return GameResult("failed", "generate_invalid", [], detail)

    async def _write_lines(self, ctx: GameContext, room: dict, theme: dict) -> str:
        """줄 쓰기: AI(있으면) → 규칙에 맞는 줄만 쓰고 나머지는 말투 틀. 돌려주는 값: ai | mixed | template"""
        lines: Dict[str, str] = {}
        title = ""
        if ctx.llm is not None:
            prompt = build_prompt(room, theme)
            ctx.budget.check(ctx.llm.worst_usd(SYSTEM, prompt, MAX_TOKENS), f"(다들 언제 돼? {room['id']})")
            try:
                data = parse_json_object(await ctx.llm.complete(SYSTEM, prompt, max_tokens=MAX_TOKENS, kind="room3")) or {}
                lines = {str(k): str(v).strip() for k, v in (data.get("lines") or {}).items()}
                title = str(data.get("title") or "").strip()
            except LLMError as e:
                logger.warning(f"다들 언제 돼? 줄 쓰기 실패 → 말투 틀 room={room['id']} error={e}")
        used_ai = used_tpl = 0
        for who in PERSON_IDS:
            for j, c in enumerate(room["people"][who]):
                by = {x["id"]: x["name"] for x in theme["cards"]}

                def good(t, c=c, who=who):
                    return t and len(t) <= 30 and not tone_errors(who, t) and not SYMBOL.search(t) \
                        and not REAL.search(t) and not BAD.search(t) and not lint_reason(theme, c, t, by)

                tpl = template_line(theme, who, c)
                if isinstance(tpl, dict):             # 카드별 이유 — 줄마다 따로 고르고, 서로 같으면 틀로
                    got = {i: lines.get(f"{who}-{j}-{i}", "") for i in c["ids"]}
                    c["t"] = {}
                    for i in c["ids"]:
                        t = got[i]
                        mine = {**c, "t": {i: t}}
                        if good(t, mine) and list(got.values()).count(t) == 1:
                            c["t"][i], used_ai = t, used_ai + 1
                        else:
                            c["t"][i], used_tpl = tpl[i], used_tpl + 1
                    continue
                t = lines.get(f"{who}-{j}", "")
                if good(t):
                    c["t"], used_ai = t, used_ai + 1
                else:
                    c["t"], used_tpl = tpl, used_tpl + 1
        ok_title = 2 <= len(title) <= 12 and not SYMBOL.search(title) and not REAL.search(title) and not BAD.search(title)
        room["title"] = title if ok_title else TITLES[zlib.crc32(room["id"].encode()) % len(TITLES)]
        return "ai" if used_ai and not used_tpl else "template" if not used_ai else "mixed"
