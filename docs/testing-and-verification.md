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
- UI 테스트는 `@testing-library/react-native`로 하고, 로직이 없는 단순 레이아웃은 생략할 수 있다.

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
