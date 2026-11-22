# PROGRESS 아카이브

최근 3일을 넘은 세션 로그를 원문 그대로 보관한다.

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
