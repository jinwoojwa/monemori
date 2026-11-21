# PROGRESS

## 현재 상태

- 초기 스켈레톤(탭 4개, SQLite 스키마 v1, repository 계층)에 하네스 기반을 도입했다.
- 검증: `scripts/verify.sh` (tsc → lint → jest) 통과. 테스트 67개. CI(`verify`)도 통과.
- 완료: F001(하네스), F002(내역 입력·수정·삭제·필터), F003(구독 CRUD), F006(가드레일 훅), F007(Git·GitHub 운영 체계).
- 진행 중: F004(리포트)를 4개 PR로 분할 — ①구독 지출 월별 계산(완료, PR #5) ②월 선택·카테고리 집계(완료, PR #7) ③차트(진행) ④CSV 내보내기.
- 대기: F005(배포), F008(구독 알림, F003에서 분리).
- 저장소: `jinwoojwa/monity` (private, 원격 HTTPS + gh 인증). `main`에 직접 push하지 않고 PR로 머지한다.

## 세션 로그

### 2026-11-21

- F002: iOS 실기기(Expo Go)에서 내역 화면 수동 확인 완료 (추가·입력 검증·수정·삭제 Alert·필터·키보드/레이아웃·홈/리포트 연동·재실행 후 데이터 유지). 문제 없음 → `completed`.
- Expo Go 실행 시 "Expo 계정 로그인 필요" 에러 발생: `npx expo login`(CLI)과 Expo Go 앱 양쪽에 같은 계정으로 로그인해 해결.

- F003: `feat/f003-subscriptions` 브랜치 시작. 알림 제외한 구독 CRUD 구현: `validateSubscriptionInput`, repository `addSubscription`·`updateSubscription`·`setSubscriptionActive`(해지/재개)·`deleteSubscription`, `listSubscriptions`의 `isActive`를 boolean으로 변환(기존엔 0/1 숫자가 타입과 불일치). 구독 화면에 등록·수정·해지/재개·삭제 UI. 테스트 51개, verify 통과. 알림은 사용자 결정으로 F003에서 분리해 F008로 이동. iOS 실기기에서 구독 화면 수동 확인 완료 → `completed`.

### 2026-11-21 (이어서)

- F003 PR #3 머지. squash된 브랜치에서 이어 작업해 충돌 → `rebase --onto`로 해결. 브랜치·이슈·PR 운영 규칙(최신 main에서 브랜치, 이슈 연동, Assignee, 유형 라벨)을 `docs/workflow.md`에 추가.
- F004 시작, 4개 PR로 분할. ①: `monthlySummary`가 등록 월 이전의 달에는 구독 지출을 제외 (이슈 #4, PR #5 머지).
- F004-②: 리포트에 월 선택(‹ ›, 이번 달로 이동)과 카테고리별 집계(지출/수입, 건수·비율) 추가. `lib/month.ts`(`currentMonth`, `shiftMonth`), `categoryBreakdown`. 홈·리포트의 현재 월을 UTC가 아닌 로컬 기준으로 수정(한국 새벽 월 경계 오류). iOS 실기기 확인 완료. 테스트 58개.

- F004-③: 리포트에 차트 추가 — 최근 6개월 수입/지출 세로 막대(이번 달이 항상 마지막, 막대 탭으로 월 선택), 카테고리별 가로 비율 막대. 차트 라이브러리 없이 `View`로 구현(`components/Charts.tsx`, `lib/chart.ts`, `monthlyTotals`). 리포트는 미래 월로 이동 불가(`isFutureMonth`), 이번 달에는 "다음 달 예상 고정비" 카드 표시. 미래 날짜 입력은 막지 않음. iOS 실기기 확인 완료. 테스트 67개.

### 2026-11-18

- F007: private 저장소 생성, description·topics·라벨 설정, squash merge만 허용, 머지 브랜치 자동 삭제.
- `.github/`에 PR 템플릿, 버그·기능 이슈 양식, `verify` CI 워크플로(Node 24) 추가.
- `.claude/hooks/block-main-push.sh` 추가: main에서 push 차단(원격에 main이 없는 최초 푸시는 허용).
- `docs/workflow.md`에 Git 규칙(GitHub Flow, 커밋, PR·이슈) 추가.
- 브랜치 보호는 무료 private 플랜이라 설정 불가(403). 훅이 대신한다.
- 푸시 문제: SSH 호스트 키 검증 실패 → HTTPS로 전환하고 `gh auth setup-git` 적용. 워크플로 푸시를 위해 gh 토큰에 `workflow` 스코프 추가.
- 커밋 정리 후 F002와 metro 설정을 별도 커밋으로 분리해 푸시.

### 2026-11-17

- `CLAUDE.md`(AGENTS.md 임포트)와 `docs/`(architecture, conventions, testing-and-verification, workflow) 작성
- `jest-expo` 도입, `node:sqlite` 인메모리 어댑터(`lib/testing/fakeSqlite.ts`)로 DB·repository 테스트 추가
- `scripts/verify.sh`, `npm run typecheck|test|verify` 스크립트 추가
- tsconfig에 `types: ["jest", "node"]` 추가 (TS 6은 types 명시 필요)
- `feature_list.json` 작성 (README 로드맵 기반)
- 커밋 4개로 정리 (스켈레톤 / 테스트 인프라 / 문서 / 추적 파일)
- F006: `stop-verify.sh`, `check-commit-msg.js` 훅 추가 및 `.claude/settings.json` 등록
- F002: `lib/validation.ts`, repository 검증 강제·`updateTransaction`·`deleteTransaction`·`listTransactions(필터)`·`listTransactionCategories`, 내역 화면 수정/삭제/필터. 테스트 51개.
- 웹 번들링 오류 수정: `metro.config.js`(wasm 에셋, COEP/COOP 헤더).
- `@testing-library/react-native`는 react 19.3 peer 충돌(ERESOLVE)로 설치 실패, 화면 컴포넌트 테스트 보류.

## 알려진 이슈

- `subscriptionExpense`는 등록 월 이전의 달을 제외하지만, 구독 해지 이력을 저장하지 않아 과거 월도 현재 활성인 구독 기준이다. `created_at`은 UTC라 월 경계에서 하루 어긋날 수 있다.
- `LATEST_SCHEMA_VERSION !== 1` 가드는 마이그레이션 추가 시 구조 변경이 필요하다.
- 내역 화면(`transactions.tsx`)은 자동 테스트가 없다. RNTL이 react 19.3과 호환되는 버전이 나오면 추가한다.
- `expo` CLI 명령(customize/export 등)이 `tsconfig.json`을 재포맷하고 `include`의 `.expo/types`, `expo-env.d.ts`를 지울 수 있다. 실행 후 `git diff tsconfig.json`을 확인해 되돌린다.
- 웹 배포 시에는 호스팅 서버에도 COEP/COOP 헤더가 필요하다 (현재는 dev 서버만 설정).
- 삭제 확인은 `Alert` 버튼 콜백을 쓰므로 웹(react-native-web)에서는 동작하지 않는다 (모바일 우선).
- 테스트 실행 시 `node:sqlite` ExperimentalWarning이 출력된다 (무해).
- CI 통과를 머지 필수 조건으로 강제할 수 없다(무료 private 플랜). 머지 전 직접 확인한다.
- `README.md`가 현재 상태(웹 실행, 개발 규칙 링크)와 맞는지 점검하지 않았다.

## 다음 세션에서 할 일

1. F003 PR 머지 확인 후 브랜치 정리
2. README 점검·갱신 (Expo Go 실행 시 Expo 계정 로그인 필요하다는 안내 포함 검토)
3. F008 알림(F003에서 분리): `expo-notifications`는 Expo Go 제약 가능성이 있어 SDK 58 문서 확인 후 development build 필요 여부 판단
