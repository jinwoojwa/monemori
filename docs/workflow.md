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

## 커밋

- Conventional Commits 형식 `<type>(<scope>): <description>`을 따른다.
- 설명은 명사형/명령문으로 쓰고 마침표를 붙이지 않는다. 본문은 `-` 항목으로 쓴다.
- 한 커밋에는 하나의 논리적 변경만 담는다.
- 커밋, 이슈, PR에 Claude-Session 트레일러나 링크를 넣지 않는다.
- 사용자가 요청했을 때만 커밋한다.
