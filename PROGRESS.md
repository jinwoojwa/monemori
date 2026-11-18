# PROGRESS

## 현재 상태

- 초기 스켈레톤(탭 4개, SQLite 스키마 v1, repository 계층)에 하네스 기반을 도입했다.
- 검증: `scripts/verify.sh` (tsc → lint → jest) 통과. 테스트 9개.
- F006(가드레일 훅) 완료: Stop 훅으로 verify 강제, 커밋 메시지 규칙 검사 훅.
- F002(내역 입력·수정·삭제·필터) 구현 완료, 화면 수동 확인 대기 중 (`in_progress`).

## 세션 로그

### 2026-11-17 (이어서)

- F002: `lib/validation.ts`(금액·날짜·월 검증, 로컬 날짜), repository에 검증 강제·`updateTransaction`·`deleteTransaction`·`listTransactions(필터)`·`listTransactionCategories` 추가, 내역 화면에 날짜·메모 입력, 수정/삭제, 유형·카테고리·월 필터 추가. 테스트 38개 통과.
- 웹 번들링 오류 수정: `expo-sqlite` 웹용 `metro.config.js` 추가 (wasm 에셋, COEP/COOP 헤더). `expo export --platform web` 번들링 성공 확인.
- `@testing-library/react-native` 설치는 react 19.3 peer 충돌(ERESOLVE)로 실패해 화면 컴포넌트 테스트는 보류.

- 커밋 4개로 정리 (스켈레톤 / 테스트 인프라 / 문서 / 추적 파일)
- F006: `.claude/hooks/stop-verify.sh`, `.claude/hooks/check-commit-msg.js` 추가 및 `.claude/settings.json` 등록, `docs/workflow.md`에 설명 추가

### 2026-11-17

- `CLAUDE.md`(AGENTS.md 임포트)와 `docs/`(architecture, conventions, testing-and-verification, workflow) 작성
- `jest-expo` 도입, `node:sqlite` 인메모리 어댑터(`lib/testing/fakeSqlite.ts`)로 DB·repository 테스트 추가
- `scripts/verify.sh`, `npm run typecheck|test|verify` 스크립트 추가
- tsconfig에 `types: ["jest", "node"]` 추가 (TS 6은 types 명시 필요)
- `feature_list.json` 작성 (README 로드맵 기반)

## 알려진 이슈

- `monthlySummary`의 `subscriptionExpense`가 월과 무관하게 활성 구독 전체를 합산한다 (F004에서 수정).
- `LATEST_SCHEMA_VERSION !== 1` 가드는 마이그레이션 추가 시 구조 변경이 필요하다.
- 내역 화면(`transactions.tsx`)은 자동 테스트가 없다. RNTL이 react 19.3과 호환되는 버전이 나오면 추가한다.
- `expo` CLI 명령(customize/export 등)이 `tsconfig.json`을 재포맷하고 `include`의 `.expo/types`, `expo-env.d.ts`를 지울 수 있다. 실행 후 `git diff tsconfig.json`을 확인해 되돌린다.
- 웹 배포 시에는 호스팅 서버에도 COEP/COOP 헤더가 필요하다 (현재는 dev 서버만 설정).
- 삭제 확인은 `Alert` 버튼 콜백을 쓰므로 웹(react-native-web)에서는 동작하지 않는다 (모바일 우선).
- 테스트 실행 시 `node:sqlite` ExperimentalWarning이 출력된다 (무해).

## 다음 세션에서 할 일

1. F002 변경 커밋
2. `npm start`로 내역 화면 수동 확인(추가·수정·삭제·필터) 후 F002를 completed로 변경
3. F003 시작: 구독 등록·수정·비활성화
