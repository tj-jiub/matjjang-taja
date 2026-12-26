# 맞짱타자

명언을 정확하게 치면 때리고, 받아치고, 다시 일어서는 한글 타자 게임입니다. 종목은 복싱과 탁구입니다.

**바로 하기: https://tj-jiub.github.io/matjjang-taja/** (설치 없이 PC와 휴대폰에서)

## 조작

가운데 큰 카드에 보이는 것만 치면 됩니다. 빨간 칸이 지금 칠 글자입니다. 휴대폰에서는 화면 자판이 나오고, 누를 글쇠가 빨갛게 켜집니다.

- **말싸움 (두 종목 공통):** 상대가 시비를 걸면 대꾸 두 개가 나옵니다. 맞는 쪽을 그대로 치면 됩니다. 첫 글자를 치는 순간 골라지고, 지우기 키로 다시 고를 수 있습니다. 엉뚱한 대꾸는 거의 안 통합니다.
- **복싱:** 검은 카드(문장)를 다 치면 때립니다. `Enter`(휴대폰은 카드 아래 단추)를 누르면 하얀 카드(단어)로 바뀌어 막거나 가드를 깹니다. 가드는 상대의 다음 큰 주먹 하나를 막을 때까지 남습니다. 기가 차면 5초 동안 연타 러시가 시작됩니다.
- **탁구:** 바꿀 필요가 없습니다. 공이 오면 단어, 공이 가면 문장이 저절로 나옵니다.
- **멈춤과 설정:** `Esc` 또는 멈춤 단추. 난이도, 소리, 음악, 화면 자판, 화면 흔들림을 바꿉니다.

## 놀이 방식

- **이야기:** 상대 다섯 명을 차례로 이깁니다.
- **무한 도전:** 복싱은 쓰러질 때까지 몇 명을 쓰러뜨리는지, 탁구는 세 번 놓칠 때까지 몇 번 넘기는지 겨룹니다. 끝나면 결과 그림을 저장하거나, 내 기록이 담긴 도전 링크를 친구에게 보낼 수 있습니다.

상대는 내 타자 속도에 맞춰 칩니다. 기록과 설정은 이 기기의 브라우저에만 저장되고, 어디로도 보내지 않습니다.

## 개발

- 실행 `npm run dev`, 배포본 `npm run build`, PC에서 바로 실행은 `play.cmd`
- 규칙 검사 `npm test`, 진짜 브라우저로 해 보기 `npm run build` 후 `npm run play` (Chrome 필요. `node scripts/play.mjs - 무한,멈춤`처럼 일부만 돌릴 수 있음)
- 난도 확인 `node scripts/balance.mjs`(복싱), `balance-pong.mjs`(탁구), `balance-endless.mjs`(무한 도전)
- `main`에 올리면 GitHub Pages에 바로 공개됩니다.

| 파일 | 내용 |
|---|---|
| `src/story.js` | 명언, 말싸움 대사(`TALK`), 상대 5명의 능력치와 대사 |
| `src/hangul.js`, `src/keyboard.js` | 두벌식 입력 (한/영 상태와 무관), 화면 자판 |
| `src/typer.js`, `src/cards.js` | 종목이 함께 쓰는 입력과 문장 카드 |
| `src/duel.js`, `src/boxing.js` | 복싱 규칙과 복싱 화면 |
| `src/rally.js`, `src/pingpong.js`, `src/ballphysics.js` | 탁구 규칙, 화면, 공 물리 |
| `src/endless.js`, `src/settings.js` | 무한 도전 규칙, 저장과 설정과 기록 |
| `src/share.js` | 결과 그림과 도전 링크 |
| `src/fighter.js`, `src/stage.js` | 동작과 래그돌, 경기장과 조명과 화질 조절 |
| `src/main.js` | 종목 고르기, 메뉴, 이야기, 입력, 카메라 |
| `src/chars.json`, `blender/build.py` | 인물 체형과 색, Blender 모델 |

재료: Poly Haven (CC0). 글꼴: Black Han Sans, IBM Plex Sans KR (OFL). 소리는 모두 코드로 합성합니다.
주소 뒤에 `?mute`를 붙이면 소리 없이 실행됩니다.
