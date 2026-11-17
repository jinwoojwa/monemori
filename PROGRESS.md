# PROGRESS

## 현재 상태

- 초기 스켈레톤(탭 4개, SQLite 스키마 v1, repository 계층)에 하네스 기반을 도입했다.
- 검증: `scripts/verify.sh` (tsc → lint → jest) 통과. 테스트 9개.
- F006(가드레일 훅) 완료: Stop 훅으로 verify 강제, 커밋 메시지 규칙 검사 훅.
- 기능 개발은 아직 시작 전이다. 다음 후보는 F002(내역 입력·수정·삭제).

## 세션 로그

### 2026-11-17 (이어서)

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
- `addTransaction`에 입력 검증이 없고 DB CHECK 제약에만 의존한다.
- 테스트 실행 시 `node:sqlite` ExperimentalWarning이 출력된다 (무해).

## 다음 세션에서 할 일

1. F006 변경 커밋 (아직 미커밋)
2. 훅이 실제 세션에서 발동하는지 확인 (`/hooks`로 로드 확인, 필요 시 재시작)
3. F002 시작: 입력 검증 포함한 내역 CRUD
