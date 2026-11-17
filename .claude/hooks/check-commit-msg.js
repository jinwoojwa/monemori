#!/usr/bin/env node
/* eslint-env node */
// PreToolUse(Bash) 훅: git commit 메시지가 프로젝트 규칙을 어기면 차단(exit 2)한다.
// 규칙은 docs/workflow.md의 "커밋" 절과 동일하다.
const fs = require('fs');

const TYPES = ['feat', 'fix', 'refactor', 'test', 'docs', 'chore', 'perf'];

function readCommand() {
  try {
    return JSON.parse(fs.readFileSync(0, 'utf8')).tool_input?.command ?? '';
  } catch {
    return '';
  }
}

// 명령에서 커밋 메시지를 추출한다. 추출할 수 없으면(-F, --amend --no-edit 등) null.
function extractMessage(command) {
  const heredoc = command.match(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n([\s\S]*?)\n\s*\2\b/);
  if (heredoc) return heredoc[3];
  const parts = [];
  const re = /(?:^|\s)(?:-m|--message)(?:\s+|=)(?:"((?:[^"\\]|\\.)*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(command))) parts.push(m[1] ?? m[2]);
  return parts.length ? parts.join('\n\n') : null;
}

function validate(message) {
  const errors = [];
  const lines = message.replace(/\s+$/, '').split('\n');
  const subject = lines[0].trim();

  const header = new RegExp(`^(${TYPES.join('|')})(\\([\\w./-]+\\))?: \\S.*$`);
  if (!header.test(subject)) {
    errors.push(`제목은 "<type>(<scope>): <description>" 형식이어야 합니다. type: ${TYPES.join(', ')}`);
  }
  if (/[.,;:!?。]$/.test(subject)) errors.push('제목 끝에 마침표나 구두점을 넣지 않습니다.');
  if (/다$/.test(subject)) errors.push('제목은 "~한다"체가 아니라 "~ 추가"처럼 명사형/명령문으로 씁니다.');

  const body = lines.slice(1);
  if (body.length && body[0].trim() !== '') errors.push('제목과 본문 사이에 빈 줄이 필요합니다.');
  for (const line of body) {
    if (line.trim() === '' || line.startsWith('- ') || /^Co-Authored-By:/i.test(line)) continue;
    errors.push(`본문은 "-" 항목으로 작성합니다: "${line}"`);
    break;
  }
  if (/Claude-Session/i.test(message)) errors.push('Claude-Session 트레일러/링크를 포함하지 않습니다.');
  return errors;
}

const command = readCommand();
if (!/\bgit\s+(?:-\S+\s+)*commit\b/.test(command)) process.exit(0);

const message = extractMessage(command);
if (message === null) process.exit(0);

const errors = validate(message);
if (errors.length) {
  process.stderr.write(`커밋 메시지 규칙 위반 (docs/workflow.md 참고):\n${errors.map((e) => `- ${e}`).join('\n')}\n`);
  process.exit(2);
}
