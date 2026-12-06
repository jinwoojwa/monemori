# 테스트와 검증

## 원칙

- 기능을 추가·변경하면 그것을 검증하는 테스트를 함께 추가한다. 컴파일만 되면 끝난 것이 아니다.
- 테스트가 실패한 상태로 완료 선언이나 커밋을 하지 않는다.

## 테스트 방침

- 러너: `jest-expo` (Expo 권장, 설정은 `jest.config.js`). TS 6은 `tsconfig.json`의 `types`에 `jest`, `node`를 명시해야 한다.
- 위치: 대상 파일 옆 `__tests__/` 디렉터리, 파일명은 `*.test.ts(x)`.
- 우선순위: `lib/repositories.ts`의 집계·변환 로직과 `lib/database.ts`의 마이그레이션을 먼저 테스트한다.
- DB 테스트는 `lib/testing/fakeSqlite.ts`의 `loadModulesWithFreshDatabase()`를 쓴다. `expo-sqlite`를 Node 내장 `node:sqlite` 인메모리 DB로 대체하고 테스트마다 모듈 상태를 초기화하므로 실기기 없이 실제 SQL과 마이그레이션을 검증한다.
- `lib/testing/`은 테스트 헬퍼 전용이며 `jest.config.js`에서 테스트 대상에서 제외한다.
- 가짜 DB(`node:sqlite`, 실험 기능)는 열어 둔 채로 두면 가비지 컬렉션 시점에 jest 워커가 SIGSEGV로 죽는 간헐 크래시가 날 수 있어, `lib/testing/jestSetup.ts`가 각 테스트 파일 종료 시 열린 가짜 DB를 모두 닫는다(`setupFilesAfterEnv`). 원인은 확정하지 못했고 재현은 안 된다. 그래도 `Test suite failed to run … SIGSEGV`가 보이면 테스트 실패가 아니라 이 크래시이니 재실행하고, 자주 나면 `--runInBand`를 검토한다.
- 테스트 제한 시간은 `jest.config.js`의 `testTimeout`(20초)이다. 기본 5초는 CI 러너(2코어)에서 화면 테스트 파일의 첫 테스트(모듈 로딩 + DB 초기화)가 병렬 부하로 넘기는 일이 있었다(`Exceeded timeout of 5000 ms`). 로컬에서는 같은 테스트가 1초 안에 끝난다. 이 오류가 보이면 코드 문제가 아니라 느린 환경 때문이니 먼저 재실행하고, 반복되면 제한 시간이나 병렬 수를 검토한다.
- UI 테스트는 `@testing-library/react-native`로 하고, 로직이 없는 단순 레이아웃은 생략할 수 있다.
- 화면 테스트는 루트의 `__tests__/screens/*.test.tsx`에 둔다. `src/app/`에는 비라우트 코드를 둘 수 없어 화면 옆에 `__tests__/`를 만들면 라우트로 인식되기 때문이다.
- 화면 테스트의 DB는 파일 상단에서 `expo-sqlite`를 `createFakeDatabase()`로 `jest.mock`하고, `beforeAll(initializeDatabase)`와 `beforeEach(clearAllTables)`(`lib/testing/resetTables.ts`)로 테스트마다 데이터를 비운다. `loadModulesWithFreshDatabase()`는 `jest.resetModules()`로 React 인스턴스를 갈라놓고, RNTL이 import 시점에 `beforeAll`/`afterAll`을 등록하므로 화면 테스트에는 쓰지 않는다.
- `expo-router`는 `useFocusEffect`를 `useEffect`로 대체해 `jest.mock`한다. 화면 이름이 필터 칩 등에 중복되면 목록 항목에만 있는 텍스트(날짜 등)로 대상을 찾는다.
- 테스트 대상 파일 이름 앞에 `@/src/app/...` 별칭으로 접근한다.

## 완료 전 검증 (필수)

```bash
npx tsc --noEmit    # 타입체크
npx expo lint       # 린트
npm test            # 테스트
```

위 세 가지는 `scripts/verify.sh`(`npm run verify`) 하나로 묶어서 실행한다. 모두 통과해야 작업을 완료로 선언한다. 하나라도 실패하면 원인을 고치고 다시 실행한다.

## 의존성 점검

- 패키지를 추가하거나 업그레이드한 뒤에는 `npx expo-doctor`를 실행한다.
- 버전 불일치는 `npx expo install --fix`로 해결한다.
