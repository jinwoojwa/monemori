import type { Transaction } from '@/types/domain';

/** Excel이 UTF-8(한글)로 인식하도록 파일 맨 앞에 붙이는 BOM. */
export const CSV_BOM = '﻿';

const HEADER = ['날짜', '유형', '카테고리', '금액', '메모'];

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
    ].join(','),
  );
  return [HEADER.join(','), ...rows].join('\r\n') + '\r\n';
}
