# 작업 워크플로

전역 규칙(`~/.claude/CLAUDE.md`)의 Task Workflow를 이 프로젝트에 적용한 내용이다.

## 추적 파일

- `feature_list.json` — 태스크 목록. 필드: `id`, `name`, `description`, `status`(`pending`|`in_progress`|`completed`), `dependencies`.
- `PROGRESS.md` — 상단 "현재 상태", 날짜별 세션 로그(최근 3일만 유지, 이전 기록은 `docs/progress/archive.md`로 이동), 마지막에 "다음 세션에서 할 일".

## 한 태스크의 진행 순서

1. `feature_list.json`에서 `pending` 태스크를 확인한다.
2. 의존 태스크가 모두 `completed`인지 확인한다.
3. 태스크 하나를 고른다.
4. 시작할 때 `in_progress`로 바꾼다.
5. 구현하고 `docs/testing-and-verification.md`의 검증을 통과시킨다.
6. 완료 조건을 충족하면 `completed`로 바꾼다.
7. `PROGRESS.md`에 변경 내용, 현재 상태, 다음 할 일을 기록한다.

## Git 규칙

### 브랜치 (GitHub Flow)

- `main`은 항상 `npm run verify`가 통과하는 상태를 유지하고 직접 push하지 않는다.
- 새 브랜치는 항상 최신 `main`에서 딴다. `git switch main && git pull` 후 `git switch -c <브랜치>`. squash merge된 브랜치에서 이어 작업하면 원본 커밋이 `main`에 다른 해시로 들어가 있어 충돌이 나므로, 머지한 브랜치는 이어 쓰지 않는다.
- 작업은 단기 브랜치에서 하고 PR로 squash merge한다. 머지한 브랜치는 삭제한다.
- 브랜치명은 `<type>/<짧은-설명>`이다. type은 커밋 타입과 같다. 예: `feat/f003-subscriptions`, `fix/web-wasm`.
- 릴리스는 `main`에 `vX.Y.Z` 태그를 붙여 표시하고, 빌드는 EAS가 담당한다.
- 저장소가 private 무료 플랜이면 브랜치 보호를 쓸 수 없으므로 `block-main-push.sh` 훅이 대신 막는다. CI 통과는 머지 전에 직접 확인한다.
- 원격은 HTTPS이며 인증은 gh를 쓴다. 새 환경에서는 `gh auth login` 후 `gh auth setup-git`을 한 번 실행한다. 워크플로 파일을 푸시하려면 토큰에 `workflow` 스코프가 필요하다(`gh auth refresh -h github.com -s workflow`).

### 커밋

- Conventional Commits 형식 `<type>(<scope>): <description>`을 따른다.
- 설명은 명사형/명령문으로 쓰고 마침표를 붙이지 않는다. 본문은 `-` 항목으로 쓴다.
- 한 커밋에는 하나의 논리적 변경만 담는다.
- 커밋, 이슈, PR에 Claude-Session 트레일러나 링크를 넣지 않는다.
- 사용자가 요청했을 때만 커밋한다.

### PR·이슈

- PR 제목도 커밋 형식을 따른다. squash merge 시 이 제목이 커밋 제목이 된다.
- PR 하나에는 논리 변경 하나만 담고, `.github/pull_request_template.md`를 채운다.
- 작업(태스크)마다 이슈를 만들고 PR 본문에 `Closes #N`으로 연결한다. 이슈 생성·PR 생성은 아래 "사용자 허용이 필요한 작업" 규칙에 따라 허용을 받은 뒤에 한다.
- 이슈와 PR에는 항상 Assignee를 지정한다(`gh issue|pr create --assignee @me`, 사후에는 `--add-assignee @me`).
- 이슈와 PR에는 유형 라벨(`bug`, `feature`, `chore`, `docs`) 중 하나를 반드시 지정한다. 영역 라벨(`db`, `ui`, `web`)은 해당하면 추가한다. 유형은 커밋 타입과 맞춘다(`feat`→`feature`, `fix`→`bug`).
- 진행 기록(`PROGRESS.md`, `feature_list.json`) 갱신은 별도 PR로 올리지 않고 다음 기능 PR에 합친다.
- 머지 전에 CI(`.github/workflows/verify.yml`, Node 24)가 통과해야 한다.
- 이슈는 `.github/ISSUE_TEMPLATE/`의 bug, feature 양식을 쓴다. 양식은 유형 라벨을 자동으로 붙인다. 라벨: 유형(`bug`, `feature`, `chore`, `docs`), 영역(`db`, `ui`, `web`).

## 사용자 허용이 필요한 작업

아래 작업은 **사용자가 그 작업을 직접 허용했을 때만** 수행한다. 이전 작업에서 받은 허용은 다음 작업에 적용되지 않으며, 구현이나 검증을 마쳤다고 알아서 진행하지 않는다.

- **push**: `git push`(브랜치 최초 푸시 `-u` 포함)
- **이슈 생성**: `gh issue create`
- **머지**: `gh pr merge`와 그에 준하는 머지 동작. 머지는 사용자가 직접 한다.

진행 순서는 다음과 같다.

1. 구현하고 `npm run verify`를 통과시킨 뒤 변경 내용을 사용자에게 보고한다.
2. 이슈·push·PR이 필요하면 어떤 작업이 필요한지 알리고 허용을 기다린다. 변경 요청이 있을 수 있으므로 그 전에는 브랜치와 로컬 커밋까지만 한다.
3. 허용이 있을 때 해당 작업만 수행한다. "PR 올리자"처럼 범위가 분명하면 그 범위의 이슈·push·PR을 함께 해도 된다.

`.claude/settings.json`의 `permissions.ask`에 위 명령을 등록해 실행 전에 항상 확인 창이 뜨게 한다.

## 자동 가드레일 (훅)

`.claude/settings.json`에 등록되어 있으며 스크립트는 `.claude/hooks/`에 있다.

- **Stop 훅** (`stop-verify.sh`): `.md`와 `feature_list.json` 이외의 변경이 있으면 `scripts/verify.sh`를 실행한다. 실패하면 종료를 차단하고 오류 로그를 돌려준다. 재시도 중(`stop_hook_active`)에는 무한 루프 방지를 위해 통과시킨다.
- **PreToolUse(Bash) 훅** (`check-commit-msg.js`): `git commit` 메시지가 위 커밋 규칙(형식, 구두점, 명사형, `-` 본문, 트레일러 금지)을 어기면 차단한다. `-F 파일`이나 `--amend --no-edit`처럼 메시지를 추출할 수 없으면 검사하지 않는다.
- **PreToolUse(Bash) 훅** (`block-main-push.sh`): `main` 브랜치에서 `git push`를 차단한다. 원격에 `main`이 아직 없는 최초 푸시는 허용한다.
- 훅을 고치면 `jq -e`로 `settings.json` 문법을 확인하고, 스크립트에 샘플 JSON을 파이프로 넣어 동작을 확인한다.
