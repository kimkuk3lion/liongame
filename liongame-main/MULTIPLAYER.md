# Firebase 4인 멀티플레이

## 기준 코드와 적용

GitHub `kimkuk3lion/liongame`의 `aec184037cb88ffbba6e363ddda1382a056008a7` (포인트 도입 및 결과창 생성) 기준입니다. 장애물, 아이템, 닉네임, 포인트와 결과창을 유지합니다. 원본 Downloads/liongame-team은 수정하지 않았으며 push/commit하지 않았습니다.

제공된 압축 파일을 새 폴더에 풀어 실행하거나, 같은 기준 커밋의 저장소에서 제공된 patch를 `git apply --check` 후 적용하세요. 원본 변경을 덮어쓰지 마세요. 저장소에 node_modules가 추적되어 있는 기존 문제가 있어 의존성 폴더는 전달 파일과 patch에서 제외합니다.

## Firebase 프로젝트 생성

1. Firebase Console에서 프로젝트를 만들고 웹 앱을 등록합니다.
2. Authentication → Sign-in method → Anonymous를 활성화합니다.
3. Realtime Database를 생성합니다. Firestore가 아닙니다. 잠금 모드로 시작합니다.
4. 프로젝트 설정의 웹 앱 `firebaseConfig`를 `.env.local`에 아래처럼 넣습니다. `.env.example`을 복사해 사용하세요.

```dotenv
VITE_FIREBASE_API_KEY=웹앱_apiKey
VITE_FIREBASE_AUTH_DOMAIN=프로젝트.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=프로젝트_ID
VITE_FIREBASE_DATABASE_URL=콘솔에_표시된_정확한_RTDB_URL
VITE_FIREBASE_APP_ID=웹앱_appId
VITE_FIREBASE_EMULATORS=false
```

웹 앱 config는 브라우저에 공개되는 식별 정보입니다. 서비스 계정 JSON, private_key, 관리자 인증 토큰은 절대 VITE 변수에 넣거나 커밋하지 마세요. 접근 권한은 Authentication과 DB rules가 통제합니다.

5. Node.js 22 이상에서 `npm ci`를 실행합니다. 이 저장소의 기존 node_modules를 재사용하지 마세요.
6. `npx firebase login`, `npx firebase use --add`로 본인 프로젝트를 선택합니다.
7. `npx firebase deploy --only database --project 프로젝트_ID`로 이 폴더의 `database.rules.json`을 배포합니다. 공개 쓰기 규칙으로 바꾸지 마세요.
8. `npm run dev`로 실행합니다. 설정 변경 후 개발 서버를 재시작하세요.
9. 배포할 때 `npm run build`로 생성되는 `docs/`를 기존 GitHub Pages 또는 정적 호스팅에 배포합니다. Vite 환경변수는 빌드 시 포함되므로 배포 빌드에도 설정해야 합니다. Authentication의 승인된 도메인 목록에 실제 호스트와 필요한 localhost를 등록합니다.

이 작업에서는 실제 Firebase 프로젝트 생성, 로그인, rules 배포, GitHub push를 수행하지 않았습니다.

## 이용 방법

- 솔로: 기존 한 기기 플레이 유지.
- 봇 연습: 기존 AI 3명과 오프라인 플레이. Firebase 설정 없이 실행됩니다.
- 방 만들기: 닉네임을 정하고 6자리 코드를 공유합니다.
- 방 찾기: 각 참가자가 별도 브라우저 프로필/기기에서 코드를 입력합니다.
- 4명이 모두 연결되면 방장이 시작합니다. 랜덤 매칭은 공통 매칭 대기실에 참가하며 4명이 연결되면 자동 시작합니다. 원격 모드에서 빈자리를 가짜 사용자나 봇으로 채우지 않습니다.
- 새로고침 후 시작 화면의 ‘이전 온라인 방 재접속’을 누르면 같은 익명 UID로 복귀합니다. 일반 창과 시크릿 창 또는 서로 다른 브라우저 프로필을 사용하면 별도 플레이어가 됩니다. 같은 프로필의 탭은 같은 사용자입니다.
- 연결이 끊긴 참가자는 슬롯을 유지하며 턴 제한 15초가 지나면 넘어갑니다. 호스트 연결이 끊기면 진행을 멈추고 복귀를 기다립니다. 자동 호스트 승계는 하지 않습니다. 방장이 나가기 버튼을 누르면 방이 종료됩니다.
- 같은 계정이 다른 창에서 호스트로 복귀하면 세션 번호로 이전 호스트의 상태 저장을 차단합니다.

## 동기화와 신뢰 범위

호스트만 물리 시뮬레이션과 점수/탈락/승패를 계산합니다. 참가자는 JSON 상태를 받아 렌더링합니다. 발사 의도에는 턴 token이 있고 DB rules는 해당 턴 소유자만 해당 token에 한 번 쓸 수 있게 합니다. 호스트도 token/소유자/대기 상태를 재검사합니다. 약 10Hz로 구슬, 장애물, 아이템, 점수, 결과, 턴 시간과 복구용 속도/아이템 재생성 시간을 저장합니다. 이동 중 재접속도 마지막 저장 지점에서 복구합니다. 네트워크 지연/단절 시 마지막 승인 상태까지 짧은 롤백이 있을 수 있습니다.

호스트 권위 모델이므로 악의적인 호스트 자체를 검증하는 독립 게임 서버는 없습니다. 경쟁 서비스에서 호스트 부정행위까지 막으려면 신뢰할 수 있는 서버/Cloud Functions에서 물리와 판정을 운영해야 합니다.

규칙은 기본 거부, 인증 후 코드로 특정 방 조회, 자기 슬롯과 자기 접속 상태만 쓰기, 방장만 시작/상태 저장, 현재 플레이어만 단일 발사를 허용합니다. 방 목록 전체 조회는 금지합니다. 방 코드를 아는 인증 사용자는 대기실과 상태를 조회할 수 있으므로 방에 개인정보를 넣지 마세요. 실제 서비스 운영 시 사용량 한도/알림, App Check, 오래된 종료 방 청소를 추가 설정하세요. 종료 방과 명령 기록의 자동 서버 청소는 포함하지 않았습니다.

## 로컬 emulator 검증

Java 21 이상과 Node.js 22 이상이 필요합니다. 실 Firebase 프로젝트 없이 `demo-liongame`으로 실행합니다.

```sh
npm ci
npx firebase emulators:start --only auth,database --project demo-liongame
```

다른 터미널에서:

```sh
npm run test:physics
npm run test:rules
VITE_FIREBASE_EMULATORS=true npm run dev:test
npx playwright install chromium
npm run test:browser
npm run test:ui
npm run typecheck
npm run build
```

테스트는 로컬 포트 9000/9099/8080을 사용합니다. rules 테스트는 demo DB 내용을 초기화하므로 브라우저 테스트와 동시에 실행하지 마세요. `VITE_FIREBASE_EMULATORS=true`는 project ID를 demo-liongame으로 강제하고 localhost에만 연결합니다. 운영 빌드에 이 옵션을 사용하지 마세요.

참고: https://firebase.google.com/docs/database/security/rules-conditions
https://firebase.google.com/docs/emulator-suite

호스트 탭은 전면에 유지하세요. 브라우저가 백그라운드 탭의 프레임 실행을 제한하면 물리 진행도 느려지거나 멈춥니다. 운영 서버/별도 Worker 기반 실행은 이번 범위에 포함되지 않습니다.
