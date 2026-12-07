import { formatLocalDate, parseAmount, isValidDate, validateTransactionInput, type TransactionInput } from '@/lib/validation';
import { SATISFACTION_LABELS, satisfactionFromLabel } from '@/lib/satisfaction';
import type { Satisfaction, Transaction } from '@/types/domain';

/** Excel이 UTF-8(한글)로 인식하도록 파일 맨 앞에 붙이는 BOM. */
export const CSV_BOM = '﻿';

const HEADER = ['날짜', '유형', '카테고리', '금액', '메모', '만족도'];

/** 스프레드시트가 수식으로 해석하는 시작 문자. 사용자가 입력한 텍스트 앞에는 작은따옴표를 붙여 무력화한다. */
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/** 사용자 입력 텍스트를 CSV 셀로 만든다. 수식 주입을 막고, 쉼표·따옴표·줄바꿈이 있으면 따옴표로 감싼다. */
export function csvCell(text: string): string {
  const safe = FORMULA_PREFIX.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** 내역을 CSV 문자열로 만든다. BOM은 포함하지 않는다. 금액은 항상 양수이고 부호는 유형 열로 표현한다. */
export function transactionsToCsv(transactions: Transaction[]): string {
  const rows = transactions.map((t) =>
    [
      t.occurredAt,
      t.type === 'income' ? '수입' : '지출',
      csvCell(t.category),
      String(t.amount),
      csvCell(t.memo ?? ''),
      t.satisfaction ? SATISFACTION_LABELS[t.satisfaction] : '',
    ].join(','),
  );
  return [HEADER.join(','), ...rows].join('\r\n') + '\r\n';
}

/** RFC 4180 방식으로 CSV 텍스트를 레코드 배열로 나눈다. BOM과 CRLF/LF/CR을 처리하고 빈 줄은 건너뛴다. */
export function parseCsv(input: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const records: string[][] = [];
  let record: string[] = [];
  let cell = '';
  let inQuotes = false;
  let cellStarted = false;

  const endCell = () => {
    record.push(cell);
    cell = '';
    cellStarted = false;
  };
  const endRecord = () => {
    endCell();
    if (record.length > 1 || record[0] !== '') records.push(record);
    record = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && !cellStarted) {
      inQuotes = true;
      cellStarted = true;
    } else if (ch === ',') {
      endCell();
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      endRecord();
    } else {
      cell += ch;
      cellStarted = true;
    }
  }
  if (inQuotes) throw new Error('따옴표가 닫히지 않았습니다. 파일이 손상되었을 수 있습니다.');
  if (cellStarted || cell !== '' || record.length > 0) endRecord();
  return records;
}

/** csvCell이 붙인 수식 무력화용 작은따옴표를 되돌린다. */
export function unescapeCsvText(text: string): string {
  return /^'[=+\-@\t\r]/.test(text) ? text.slice(1) : text;
}

export type CsvImportResult = { rows: TransactionInput[]; errors: string[] };

// 이전 버전에서 내보낸 파일에는 만족도 열이 없으므로 앞의 5개 열만 필수이고 6번째 '만족도'는 있으면 읽는다.
const EXPECTED_HEADER = ['날짜', '유형', '카테고리', '금액', '메모'];
const SATISFACTION_HEADER = '만족도';
const MAX_REPORTED_ERRORS = 5;

/**
 * 내보낸 CSV를 내역 입력값으로 변환한다. 오류가 하나라도 있으면 호출한 쪽이 전체를 거부해야 한다.
 * 오늘(today, 테스트에서 고정하려고 받는다)보다 뒤의 날짜는 거부한다. 기록 폼과 같은 규칙이며, 미래 월은
 * 내역·리포트에서 볼 수 없어 가져와도 화면에서 확인할 수 없기 때문이다.
 */
export function parseTransactionsCsv(text: string, today: string = formatLocalDate()): CsvImportResult {
  let records: string[][];
  try {
    records = parseCsv(text);
  } catch (e) {
    return { rows: [], errors: [e instanceof Error ? e.message : 'CSV를 읽지 못했습니다.'] };
  }
  if (records.length === 0) return { rows: [], errors: ['파일이 비어 있습니다.'] };

  const header = records[0].map((h) => h.trim());
  const hasSatisfaction = header[5] === SATISFACTION_HEADER;
  const validHeader =
    EXPECTED_HEADER.every((name, i) => header[i] === name) && (header.length === 5 || (header.length === 6 && hasSatisfaction));
  if (!validHeader) {
    return { rows: [], errors: ['이 앱에서 내보낸 CSV가 아닙니다. 첫 줄이 "날짜,유형,카테고리,금액,메모,만족도"(만족도 열은 없어도 됩니다)여야 합니다.'] };
  }
  const maxCells = hasSatisfaction ? 6 : 5;

  const rows: TransactionInput[] = [];
  const errors: string[] = [];
  let omitted = 0;
  const report = (message: string) => {
    if (errors.length < MAX_REPORTED_ERRORS) errors.push(message);
    else omitted++;
  };

  records.slice(1).forEach((cells, index) => {
    const line = index + 2; // 헤더가 1행
    if (cells.length < 4 || cells.length > maxCells) return report(`${line}행: 열 개수가 맞지 않습니다.`);
    const [dateText, typeText, categoryText, amountText, memoText = '', satisfactionText = ''] = cells;
    const date = dateText.trim();
    if (!isValidDate(date)) return report(`${line}행: 날짜는 YYYY-MM-DD 형식의 실제 날짜여야 합니다.`);
    if (date > today) return report(`${line}행: 오늘(${today}) 이후 날짜는 가져올 수 없습니다.`);
    const type = typeText.trim() === '수입' ? 'income' : typeText.trim() === '지출' ? 'expense' : null;
    if (!type) return report(`${line}행: 유형은 "수입" 또는 "지출"이어야 합니다.`);
    const amount = parseAmount(amountText);
    if (amount === null) return report(`${line}행: 금액은 1원 이상의 정수여야 합니다.`);
    let satisfaction: Satisfaction | undefined;
    if (satisfactionText.trim() !== '') {
      satisfaction = satisfactionFromLabel(satisfactionText);
      if (!satisfaction) return report(`${line}행: 만족도는 "아쉬워요", "보통이에요", "만족해요", "어쩔 수 없어요" 중 하나이거나 비워 두어야 합니다.`);
    }
    const input: TransactionInput = {
      amount,
      type,
      category: unescapeCsvText(categoryText).trim(),
      memo: unescapeCsvText(memoText),
      occurredAt: date,
      satisfaction,
    };
    const error = validateTransactionInput(input);
    if (error) return report(`${line}행: ${error}`);
    rows.push(input);
  });

  if (omitted > 0) errors.push(`그 밖에 ${omitted}개 행에 오류가 더 있습니다.`);
  if (errors.length === 0 && rows.length === 0) errors.push('가져올 내역이 없습니다.');
  return { rows, errors };
}
