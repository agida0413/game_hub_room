"""「아무도 없는 단체방」 이미지 · 음악 만들기 — 「10초 뒤의 나」 gen.py 와 같은 Gemini 이미지 · Lyria 모델

실행 (GEMINI_API_KEY 필요, 키는 출력하지 않는다):
  python gen.py --out ../../frontend/public/room [--only cover,hall] [--music] [--force]
결과: img/<이름>.webp (1280px, 무문자) · music/<이름>.mp3
비용(대략): 이미지 장당 $0.04 · 음악 곡당 $0.05~0.1 — 이 게임 상한 ₩5,000 (사용자 승인 2026-11-23)
법적 검토: 모든 장면 · 인물은 지어낸 것 — 실존 장소 · 인물 · 상표 · 메신저 · 글자 없음.
  프로필 사진은 사람을 알아볼 수 없는 것(사물 · 풍경 · 동물 · 뒷모습)만.
"""
import argparse
import asyncio
import io
import os
import sys
from pathlib import Path

IMAGE_MODEL = os.getenv("ROOM_IMAGE_MODEL", "gemini-3.1-flash-image")
MUSIC_LONG = os.getenv("ROOM_MUSIC_MODEL", "lyria-3.5")
MUSIC_CLIP = os.getenv("ROOM_MUSIC_CLIP_MODEL", "lyria-3-clip-preview")

STYLE = ("Cinematic still photograph for a Korean psychological horror mystery game. Moody low-key lighting, deep "
         "violet and crimson accents against blue-black shadows, subtle film grain, realistic, high detail, premium "
         "movie-poster quality. Absolutely NO text, NO letters, NO numbers, NO signs, NO logos, NO watermark anywhere — "
         "any screen shows only abstract soft light. No visible human faces (backs, silhouettes or hands only). ")

# 이름: (비율, 프롬프트)
IMAGES = {
    "cover": ("16:9", "A smartphone lying on a dark floor of an empty room at night, its screen glowing violet with "
                      "abstract blurred chat bubbles of light, the glow spilling across the floor; far behind, a door "
                      "ajar with thin red light leaking through. Lonely, eerie, wide composition, empty space on the left."),
    "case001": ("16:9", "An old abandoned three-storey concrete campus building at night in light rain, scaffolding and "
                        "a construction fence, all windows dark except one tiny basement window glowing faint red. "
                        "Wet ground reflecting a single street lamp."),
    "hall": ("16:9", "A long dark corridor inside an old disused concrete building, peeling paint, a heavy iron door at "
                     "the far end left slightly ajar, a faint red glow from the gap, dust in a weak beam of light, "
                     "taken on an old phone, slightly grainy."),
    "busstop": ("16:9", "A blurry night photo of an empty bus shelter under a sodium street lamp right after rain, wet "
                        "asphalt with long reflections. Far away, a single small figure in a gray hoodie seen from "
                        "behind, walking alone toward a dark old building. Slight motion blur, zoomed-in phone photo."),
    "end_a": ("16:9", "Inside a small photographic darkroom lit by a dim red safelight, drying film strips hanging on a "
                      "line, a sink with a dripping tap; a heavy iron door is swung wide open and cold white flashlight "
                      "beams pour in, dust glowing. Feeling of rescue and relief."),
    "end_b": ("16:9", "A heavy iron basement door at the bottom of a concrete stairwell at night, closed, rain water "
                      "trickling down the steps, a faint red light under the door crack, nobody around. Ominous, hopeless."),
    "end_c": ("16:9", "A smartphone face-up on a desk in a pitch-dark room, screen glowing with abstract violet light; "
                      "in the glossy black window behind it a faint blurred silhouette stands where no one is in the room. "
                      "Uncanny, quiet horror."),
    # 증거 — 증거마다 사진 한 장 (사용자 지시 2026-11-23: 글 대신 사진)
    "ev_police": ("16:9", "A smartphone lying face-down on wet asphalt near a dark campus back gate at night, its screen "
                          "edge completely dark, a puddle reflecting a distant street lamp, police-tape-red bokeh far away."),
    "ev_clubkey": ("16:9", "A small ring of keys with a violet tag lying on a cluttered club room desk at night next to a "
                           "charging tablet whose screen glows softly, film cameras on a shelf behind, dim lamp."),
    "ev_key": ("16:9", "Close-up of an old brass key with a red plastic tag hanging from a hook in shadow, a heavy iron door "
                       "behind it out of focus, red safelight glow."),
    "ev_rain": ("16:9", "The first raindrops darkening a dry concrete sidewalk under a street lamp at night, half the "
                        "pavement still dry, half wet and shining, close low angle."),
    "ev_deleted": ("16:9", "A phone screen in darkness showing a single blurred empty speech bubble fading into static and "
                           "glitch, abstract, no text, violet and red glow, extreme close-up."),
    "ev_voice": ("16:9", "Extreme close-up of a single water drop falling from an old tap into a stained sink under a dim red "
                         "darkroom safelight, ripples, a dark iron door blurred in the background."),
    "ev_call": ("16:9", "A smartphone lying face-down on rumpled dorm bed sheets, a faint glow escaping from under it, a "
                        "small desk lamp, two beds in a small dark dorm room, quiet and sad."),
    "ev_alibi": ("16:9", "View through the glass of a small anonymous 24-hour shop at night from outside, bright fluorescent "
                         "interior, empty counter, a figure seen only from behind stacking shelves, no signage at all."),
    "ev_hoodie": ("16:9", "A plain gray hoodie with two thin white stripes on the sleeve hanging on the back of a desk chair in "
                          "a dark dorm room, soft window light, the other hook empty."),
    "ev_game": ("16:9", "A gaming desk in a dark bedroom: a headset resting on the desk, a monitor glowing with abstract "
                        "colorful light only, an energy drink can, cables, late night."),
    "ev_tablet": ("16:9", "An old tablet propped on a desk in an empty dark club room at night, the screen glowing violet "
                          "with abstract shapes, a chair pushed back as if someone just left, film cameras on shelves."),
    "ev_door": ("16:9", "Inside a pitch-dark room, a hand pressed flat against the inside of a heavy iron door, faint red "
                        "light from below, scratches on the paint, desperation, no face."),
    "ev_unknown": ("16:9", "A laptop open on a table in a completely dark unknown room, screen glowing cold white-violet, "
                           "an empty chair, curtains slightly moving, the clock feeling of 3 a.m., eerie."),
    "ev_rumor": ("16:9", "An empty intercity bus terminal at night, rows of empty plastic seats, flickering fluorescent "
                         "lights, no signs, nobody there."),
    "x_time": ("16:9", "Close-up of wet black asphalt at night with long golden street-lamp reflections and raindrop "
                       "ripples, a phone camera held at the edge of frame by a hand, cinematic."),
    "x_alone": ("16:9", "A single line of wet footprints on a dark pavement leading toward a dark old building, one person's "
                        "footprints only, a second set far behind following, night, rain sheen."),
    "x_door": ("16:9", "A brass key inserted in the lock of a heavy iron basement door, turned, a red glow under the door, "
                       "darkness around, ominous."),
    "x_ghost": ("16:9", "Over-the-shoulder view from behind of a small person in a cardigan sitting in a dark club room "
                        "typing on a glowing tablet, the glow lighting only their hands, back of the head only."),
    "x_rumor": ("16:9", "A campus back gate at night in rain with a single street lamp, an empty road leading away, a bus "
                        "stop shelter in the distance, nobody, no signs."),
    "x_mn": ("16:9", "A wall clock above a small shop counter at night showing roughly eleven o'clock with plain hands and "
                     "NO numerals, fluorescent light, an apron hanging on a hook."),
    "bg_chat": ("16:9", "Rain-streaked dark window at night, blurred violet and red city lights behind the drops, very dark, "
                        "soft, usable as a subtle background texture."),
    # CASE 002 「아직 한 명 남았어」 전용 — 아직 만들지 않음 (Gemini 결제 실패 2026-11-23, 지금은 1단계 사진 재사용).
    #   충전 후: python gen.py --out ... --only c2_cover,c2_dorm,c2_album,c2_door_phone,c2_camera,c2_end_a
    "c2_cover": ("16:9", "A dark dormitory room at 3 a.m. seen from a bed by the window: across the room an empty bed by "
                         "the door, a laptop glowing on a desk, rain on the window, violet and cold blue light, eerie calm."),
    "c2_dorm": ("16:9", "A slightly blurry night phone photo of a small two-bed dorm room taken from the window-side bed, "
                        "the door-side bed neatly made and empty, a folded paper crane on that bed's shelf."),
    "c2_album": ("16:9", "A grid of small blurred candid photo thumbnails glowing on a phone screen in darkness, abstract "
                         "shapes only, no faces, no text, one thumbnail glowing red, a thumb hovering over it."),
    "c2_door_phone": ("16:9", "A smartphone lying on a gaming desk at night lighting up with a notification glow, the blurred "
                              "preview shows only a dark iron door shape, a headset and a game monitor in the background."),
    "c2_camera": ("16:9", "An old film camera on an empty shelf in a dark club room, the shelf around it bare, a strap "
                          "hanging, a red standby light faintly glowing, ominous."),
    "c2_end_a": ("16:9", "Early morning blue light through a dorm window, two mugs on a desk, a folded paper crane, rain "
                         "stopped, quiet relief, no people."),
    "av_he": ("1:1", "A single white folded paper crane on a wooden windowsill at blue hour, soft, gentle, melancholic."),
    "av_mn": ("1:1", "A mountain ridge silhouette at dusk under a violet sky, calm and orderly."),
    "av_jy": ("1:1", "Silhouette of a cat sitting on a window ledge at night against blurred city lights."),
    "av_hw": ("1:1", "A cheerful fluffy dog seen from the side on a grassy riverside at sunset, warm and playful."),
    "av_sb": ("1:1", "A small pressed violet flower lying between the pages of an old open book, close-up, soft light."),
    "av_dy": ("1:1", "A person in a gray hoodie seen strictly from behind, sitting on a rooftop edge at dusk, hood up, "
                     "head turned away, city haze far below."),
    "av_room": ("1:1", "Rolls of 35mm film and small contact prints scattered on a table under a red darkroom safelight, "
                       "close-up, moody."),
}

MUSIC = {
    "chat": (MUSIC_LONG, "Instrumental only, no vocals. Uneasy late-night ambient for reading a silent group chat: soft "
                         "detuned electric piano notes, a low warm drone, faint distant dripping water texture, subtle "
                         "vinyl crackle, sparse and unsettling, 66 bpm, seamless loop feel, about two minutes."),
    "tense": (MUSIC_LONG, "Instrumental only, no vocals. Creeping psychological horror escalation: a steady low pulse like "
                          "a slow heartbeat, scraping bowed metal, high tremolo strings slowly rising, occasional dull "
                          "metallic door thuds far away, tense but restrained, seamless loop feel, about two minutes."),
    "sting": (MUSIC_CLIP, "Instrumental only, no vocals. Short revelation sting: a deep low impact, then a fragile music "
                          "box phrase in a minor key and soft strings fading into silence, cinematic horror mystery."),
}


def to_webp(data: bytes, width: int = 1280) -> bytes:
    from PIL import Image
    im = Image.open(io.BytesIO(data)).convert("RGB")
    w = width if im.width >= im.height * 1.2 else 640   # 프로필(정사각형)은 640px 이면 충분
    if im.width > w:
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, "WEBP", quality=80, method=6)
    return out.getvalue()


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--only", default="")
    ap.add_argument("--music", action="store_true", help="음악도 만든다")
    ap.add_argument("--no-images", action="store_true")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        print("GEMINI_API_KEY 가 필요합니다", file=sys.stderr)
        return 2
    from google import genai
    from google.genai import types
    client = genai.Client(api_key=key, http_options=types.HttpOptions(timeout=240_000, api_version="v1beta"))
    out = Path(a.out)
    (out / "img").mkdir(parents=True, exist_ok=True)
    (out / "music").mkdir(parents=True, exist_ok=True)
    only = {x for x in a.only.split(",") if x}
    sem = asyncio.Semaphore(3)
    spent = {"img": 0, "music": 0}

    async def image(name, aspect, prompt):
        p = out / "img" / f"{name}.webp"
        if p.exists() and not a.force:
            return
        async with sem:
            for attempt in range(3):
                try:
                    res = await client.aio.models.generate_content(
                        model=IMAGE_MODEL, contents=STYLE + prompt,
                        config=types.GenerateContentConfig(response_modalities=["IMAGE"],
                                                           image_config=types.ImageConfig(aspect_ratio=aspect)))
                    for cand in res.candidates or []:
                        for part in (cand.content.parts if cand.content else []) or []:
                            if part.inline_data and part.inline_data.data:
                                p.write_bytes(to_webp(part.inline_data.data))
                                spent["img"] += 1
                                print(f"✓ img {name} {p.stat().st_size // 1024}KB", flush=True)
                                return
                    print(f"… img {name} 응답에 이미지 없음 (시도 {attempt + 1})", flush=True)
                except Exception as e:  # noqa: BLE001
                    print(f"… img {name} 실패 {type(e).__name__}: {str(e)[:160]}", flush=True)
            print(f"✘ img {name}", flush=True)

    async def music(name, model, prompt):
        p = out / "music" / f"{name}.mp3"
        if p.exists() and not a.force:
            return
        async with sem:
            for attempt in range(2):
                try:
                    res = await client.aio.models.generate_content(model=model, contents=prompt)
                    for cand in res.candidates or []:
                        for part in (cand.content.parts if cand.content else []) or []:
                            if part.inline_data and part.inline_data.data:
                                p.write_bytes(part.inline_data.data)
                                spent["music"] += 1
                                print(f"✓ music {name} {p.stat().st_size // 1024}KB ({part.inline_data.mime_type})", flush=True)
                                return
                    print(f"… music {name} 소리 없음 (시도 {attempt + 1})", flush=True)
                except Exception as e:  # noqa: BLE001
                    print(f"… music {name} 실패 {type(e).__name__}: {str(e)[:160]}", flush=True)
            print(f"✘ music {name}", flush=True)

    jobs = []
    if not a.no_images:
        jobs += [image(n, asp, pr) for n, (asp, pr) in IMAGES.items() if not only or n in only]
    if a.music:
        jobs += [music(n, m, pr) for n, (m, pr) in MUSIC.items() if not only or n in only]
    await asyncio.gather(*jobs)
    print(f"생성: 이미지 {spent['img']}장 · 음악 {spent['music']}곡 (대략 ${spent['img'] * 0.04 + spent['music'] * 0.1:.2f})")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
