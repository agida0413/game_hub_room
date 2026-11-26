"""
배치 검증기 = 게임 엔진의 검증 — 파이썬으로 옮긴 규칙이 프론트 원본과 어긋나지 않는지

  1) JS 엔진이 낸 결과 스냅숏(tests/fixtures — tools/game_content/export_snapshots.mjs)과 파이썬 결과가 한 글자까지 같은지
     (이 부분은 프론트 파일 없이도 돈다 — 배치 이미지 · Jenkins)
  2) 프론트 원본 파일(아이콘 · 금칙어 · 사진 · 사례 id · 주제 · 금지 규칙)과 배치의 복사본이 같은지 — 저장소 전체가 있을 때만
게임 데이터나 규칙이 바뀌면: node tools/game_content/export_snapshots.mjs 로 스냅숏을 다시 만들고 이 시험을 통과시킨다.
"""
import json
import re
from pathlib import Path

import pytest

from batch_app.games import room3 as R

HERE = Path(__file__).resolve().parent
FRONT = HERE.parents[1] / "frontend"
GAMES = FRONT / "src" / "games"
need_front = pytest.mark.skipif(not (GAMES / "room3").exists(), reason="프론트 원본이 없는 곳 (배치 이미지)")


def _fixture(name):
    return json.loads((HERE / "fixtures" / name).read_text(encoding="utf-8"))


# ----------------------------------------------------------------------------- JS 결과와 비교 (스냅숏)
def test_room3_validator_matches_js_engine_exactly():
    variants = _fixture("room3_parity.json")
    assert len(variants) >= 24 + 40
    for v in variants:
        py = R.validate_room(v["room"])
        js = v["js"]
        assert (py["ok"], py["errs"], py["solutions"], py["worst"]) == (js["ok"], js["errs"], js["solutions"], js["worst"]), v["name"]
        assert py["solutions"] == v["solutions"]
    assert sum(1 for v in variants if not v["js"]["ok"]) >= 40          # 망가뜨린 방은 모두 떨어진다


def test_room3_handwritten_rooms_pass_batch_checks():
    """손으로 쓴 방 24개 — 배치의 말투 · 금지 규칙 검사도 통과해야 한다 (검사가 너무 엄하지 않은지)"""
    by = R.theme_by_id()
    rooms = [v["room"] for v in _fixture("room3_parity.json") if ":" not in v["name"]]
    assert len(rooms) == 24
    for room in rooms:
        assert R.check_room(room, by[room["theme"]]) == [], room["id"]


# ----------------------------------------------------------------------------- 프론트 원본과 비교
def _src(rel: str) -> str:
    return (FRONT / rel).read_text(encoding="utf-8")


@need_front
def test_room3_snapshot_is_fresh():
    src = _src("src/games/room3/themes.js")
    pairs = set(re.findall(r"id: '([a-z0-9]+)', title: '([^']+)'", src))
    assert pairs == {(t["id"], t["title"]) for t in R.themes()}, "주제가 바뀌었다 — export_snapshots.mjs"
    for t in R.themes():
        for c in t["cards"]:
            assert f"id: '{c['id']}', name: '{c['name']}'" in src, (t["id"], c)
    rooms = _src("src/games/room3/rooms.js")
    js_ids = re.findall(r"id: '([a-z0-9]+)', theme:", rooms)
    snap_ids = [v["room"]["id"] for v in _fixture("room3_parity.json") if ":" not in v["name"]]
    assert js_ids == snap_ids, "방이 바뀌었다 — export_snapshots.mjs"


@need_front
def test_room3_rules_match_frontend_test():
    src = _src("tests/room3.test.mjs")
    assert re.search(r"const REAL = /(.*?)/\n", src).group(1) == R.REAL.pattern
    assert re.search(r"const BAD = /(.*?)/\n", src).group(1) == R.BAD.pattern
    # 말투 규칙 (tone_errors 가 옮긴 것)
    for line in ("assert.match(t, /ㅋ/, t)", "assert.match(t, /[.]$/, t)", "assert.match(t, /\\.\\.\\./, t)",
                 "assert.match(t, /!/, t)", "assert.ok(!/ㅋ|!/.test(t), t)", "assert.ok(!/ㅠ|~/.test(t), t)"):
        assert line in src, line
    # 엔진 검증기의 오류 문장 (validate_room 이 같은 문장을 낸다)
    eng = _src("src/games/room3/engine.js")
    for msg in ("정답 조합이 없음", "시작 제안이 정답", "(2~${worstCap} 아님)", "room.level === 0 ? 4 : MAX_TRIES", "쉬움은 정답 6~10개", "여러 카드는 카드별 이유", "카드별 이유가 카드와 안 맞음", "보통은 정답 2~3개",
                "어려움은 정답 딱 1개", "조건 없음", "한 줄 길이", "없는 칩 · 카드", "조건이 전부"):
        assert msg in eng, msg
    assert f"export const MAX_TRIES = {R.MAX_TRIES}" in eng   # 보통 · 어려움 최악 제안 수 상한 = 한 판 제안 횟수
