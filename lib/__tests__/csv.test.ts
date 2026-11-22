import { csvCell, transactionsToCsv } from '@/lib/csv';
import type { Transaction } from '@/types/domain';

const tx = (overrides: Partial<Transaction>): Transaction => ({
  id: 1,
  amount: 5000,
  type: 'expense',
  category: '식비',
  memo: null,
  occurredAt: '2026-11-01',
  createdAt: '2026-11-01 00:00:00',
  ...overrides,
});

describe('csvCell', () => {
  it('일반 텍스트는 그대로 둔다', () => {
    expect(csvCell('점심')).toBe('점심');
    expect(csvCell('')).toBe('');
  });

  it('쉼표·따옴표·줄바꿈이 있으면 따옴표로 감싸고 따옴표는 두 번 쓴다', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('줄\n바꿈')).toBe('"줄\n바꿈"');
  });

  it('수식으로 시작하는 텍스트는 작은따옴표를 붙여 무력화한다', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-1')).toBe("'-1");
    expect(csvCell('@cmd')).toBe("'@cmd");
  });

  it('수식 무력화와 따옴표 감싸기가 함께 적용된다', () => {
    expect(csvCell('=A1,B1')).toBe('"\'=A1,B1"');
  });
});

describe('transactionsToCsv', () => {
  it('헤더만 있는 CSV를 돌려준다 (내역 없음)', () => {
    expect(transactionsToCsv([])).toBe('날짜,유형,카테고리,금액,메모\r\n');
  });

  it('내역을 한 줄씩 날짜,유형,카테고리,금액,메모 순으로 만든다', () => {
    const csv = transactionsToCsv([
      tx({ memo: '점심' }),
      tx({ id: 2, type: 'income', category: '급여', amount: 2000000, occurredAt: '2026-11-25' }),
    ]);
    expect(csv).toBe(
      ['날짜,유형,카테고리,금액,메모', '2026-11-01,지출,식비,5000,점심', '2026-11-25,수입,급여,2000000,', ''].join('\r\n'),
    );
  });

  it('메모의 특수문자를 이스케이프한다', () => {
    const csv = transactionsToCsv([tx({ memo: '커피, "아메리카노"' })]);
    expect(csv).toContain('"커피, ""아메리카노"""');
  });
});
