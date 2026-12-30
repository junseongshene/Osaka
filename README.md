# 오사카 가족 여행 플래너

날짜별 일정 짜기, 숙소 근처 맛집, 주변 여행지(오사카·교토·나라·근교)를 지도에서 보는 정적 웹앱입니다. 빌드 없이 파일 그대로 동작합니다.

## GitHub Pages로 배포

1. 저장소를 만들고 이 폴더를 올립니다. `Pages/`(저장해 둔 타베로그 원본)는 `.gitignore`로 제외돼 있어요.
2. 저장소 Settings → Pages → Source를 `Deploy from a branch`, Branch를 `main` / `(root)`로 지정합니다.
3. `https://<사용자명>.github.io/<저장소명>/`으로 열립니다.

## 배포 전 필수: 구글 지도 키 제한

`config.js`의 키는 브라우저에 그대로 보입니다. Google Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보에서 이 키에

- 웹사이트 제한(HTTP 리퍼러): `https://<사용자명>.github.io/*`
- API 제한: Maps JavaScript API, Places API (New)
- 결제 예산 알림

을 설정하세요. 제한이 없으면 다른 사람이 키를 가져다 써서 요금이 나올 수 있어요.

## 일정 공유

공유 버튼(오른쪽 위)에서 두 가지를 고를 수 있어요.

- **함께 편집**: 방 링크를 받은 사람끼리 같은 일정을 실시간으로 봅니다. 아래 Firebase 설정이 필요해요. 설정 전에는 이 항목이 나타나지 않고 사본 링크만 쓸 수 있습니다.
- **사본 링크**: 일정 전체를 링크에 담아 한 번 보냅니다. 서버가 필요 없고, 보낸 뒤의 변경은 전달되지 않아요.

### 함께 편집 켜기 (Firebase Realtime Database)

1. https://console.firebase.google.com 에서 프로젝트를 만들고 Realtime Database를 추가합니다. 위치는 가까운 asia-southeast1 권장, 잠금 모드로 시작.
2. 규칙 탭에 `database.rules.json` 내용을 붙여넣고 게시합니다.
3. 데이터베이스 주소(`https://…firebasedatabase.app`)를 `config.js`의 `FIREBASE_DB_URL`에 넣습니다.

동작과 한계:

- 방 코드는 22자 무작위 문자열이고 링크가 곧 열쇠입니다. 링크를 아는 사람은 누구나 볼 수 있고 고칠 수 있어요. 가족에게만 보내세요.
- 규칙은 `rooms/<코드>`만 허용하고 크기(100KB)와 형식을 제한합니다. 공개 저장소라 이 규칙이 보호의 전부예요.
- 동시에 고치면 마지막 저장이 이깁니다(전체 일정 단위). 입력 중인 칸은 입력이 끝난 뒤에 상대 변경을 반영해요.
- 오프라인에서 고친 내용은 다시 연결될 때 올라갑니다. 그 사이 가족도 고쳤다면 어느 쪽을 쓸지 묻습니다.

## 아이콘

`icon.png`(원본)에서 `icons/` 안의 192·512·maskable·apple-touch·favicon 크기를 만들어 두었습니다. 아이콘을 바꾸면 같은 파일명으로 다시 만들어 넣으세요.

## 데이터

- `restaurants.js`: 숙소 도보 20분 이내 타베로그 목록 (2026-12-03 기준)
- `places.js`, `places-kn.js`: 주변 여행지, 교토·나라 후보. `min`은 숙소 기준 추정 소요(분)입니다.
- `vendor/`: 지도 핀 묶음 라이브러리(markerclusterer 2.5.3)
