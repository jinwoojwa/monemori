import { CSV_BOM, csvCell, parseCsv, parseTransactionsCsv, transactionsToCsv, unescapeCsvText } from '@/lib/csv';
import type { Transaction } from '@/types/domain';

const tx = (overrides: Partial<Transaction>): Transaction => ({
  id: 1,
  amount: 5000,
  type: 'expense',
  category: '식비',
  memo: null,
  satisfaction: null,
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
    expect(transactionsToCsv([])).toBe('날짜,유형,카테고리,금액,메모,만족도\r\n');
  });

  it('내역을 한 줄씩 날짜,유형,카테고리,금액,메모,만족도 순으로 만든다', () => {
    const csv = transactionsToCsv([
      tx({ memo: '점심', satisfaction: 1 }),
      tx({ id: 2, type: 'income', category: '급여', amount: 2000000, occurredAt: '2026-11-25' }),
      tx({ id: 3, category: '교통', amount: 1450, occurredAt: '2026-11-26', satisfaction: 3 }),
      tx({ id: 4, category: '쇼핑', amount: 9000, occurredAt: '2026-11-27', satisfaction: 2 }),
    ]);
    expect(csv).toBe(
      [
        '날짜,유형,카테고리,금액,메모,만족도',
        '2026-11-01,지출,식비,5000,점심,아쉬워요',
        '2026-11-25,수입,급여,2000000,,',
        '2026-11-26,지출,교통,1450,,만족해요',
        '2026-11-27,지출,쇼핑,9000,,보통이에요',
        '',
      ].join('\r\n'),
    );
  });

  it('메모의 특수문자를 이스케이프한다', () => {
    const csv = transactionsToCsv([tx({ memo: '커피, "아메리카노"' })]);
    expect(csv).toContain('"커피, ""아메리카노"""');
  });
});

describe('parseCsv', () => {
  it('쉼표·줄바꿈으로 레코드를 나누고 BOM·CRLF·마지막 개행을 처리한다', () => {
    expect(parseCsv(`${CSV_BOM}a,b\r\n1,2\r\n`)).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseCsv('a,b\n1,2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseCsv('a,b\r1,2\r')).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('따옴표 안의 쉼표·줄바꿈·이중 따옴표를 처리한다', () => {
    expect(parseCsv('"a,b","say ""hi""","줄\n바꿈"\n')).toEqual([['a,b', 'say "hi"', '줄\n바꿈']]);
  });

  it('빈 셀과 빈 줄을 처리한다', () => {
    expect(parseCsv('a,,c\n\n,,\n')).toEqual([['a', '', 'c'], ['', '', '']]);
    expect(parseCsv('')).toEqual([]);
  });

  it('따옴표가 닫히지 않으면 예외를 던진다', () => {
    expect(() => parseCsv('a,"b\n')).toThrow('따옴표');
  });
});

describe('unescapeCsvText', () => {
  it('수식 무력화용 작은따옴표만 제거한다', () => {
    expect(unescapeCsvText("'=SUM(A1)")).toBe('=SUM(A1)');
    expect(unescapeCsvText("'+1")).toBe('+1');
    expect(unescapeCsvText("'일반")).toBe("'일반");
    expect(unescapeCsvText('=그대로')).toBe('=그대로');
  });
});

describe('parseTransactionsCsv', () => {
  const header = '날짜,유형,카테고리,금액,메모';
  const headerWithSatisfaction = '날짜,유형,카테고리,금액,메모,만족도';

  it('내보낸 CSV를 입력값으로 되돌린다 (왕복)', () => {
    const original = [
      tx({ memo: '점심' }),
      tx({ id: 2, type: 'income', category: '급여', amount: 2000000, occurredAt: '2026-11-25' }),
      tx({ id: 3, category: '=위험,카테고리', memo: '커피, "아메리카노"\n두 번째 줄' }),
      tx({ id: 4, memo: '+1 이벤트' }),
      tx({ id: 5, memo: '배달', satisfaction: 1 }),
      tx({ id: 6, satisfaction: 3 }),
    ];
    const { rows, errors } = parseTransactionsCsv(CSV_BOM + transactionsToCsv(original));

    expect(errors).toEqual([]);
    expect(rows).toEqual(
      original.map((t) => ({ amount: t.amount, type: t.type, category: t.category, memo: t.memo ?? '', occurredAt: t.occurredAt, satisfaction: t.satisfaction ?? undefined })),
    );
  });

  it('금액의 쉼표와 4열(메모 생략) 행을 허용한다', () => {
    const { rows, errors } = parseTransactionsCsv(`${header}\n2026-11-01,지출,식비,"12,000"\n`);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ amount: 12000, memo: '' });
  });

  it('만족도 열이 없는 이전 버전 파일도 가져온다', () => {
    const { rows, errors } = parseTransactionsCsv(`${header}\n2026-11-01,지출,식비,5000,점심\n`);

    expect(errors).toEqual([]);
    expect(rows[0].satisfaction).toBeUndefined();
  });

  it('만족도 이름을 읽고 비어 있으면 미평가로 둔다', () => {
    const { rows, errors } = parseTransactionsCsv(
      [
        headerWithSatisfaction,
        '2026-11-01,지출,식비,5000,,아쉬워요',
        '2026-11-02,지출,식비,5000,,보통이에요',
        '2026-11-03,지출,식비,5000,,만족해요',
        '2026-11-04,지출,식비,5000,,',
        '2026-11-05,수입,급여,5000,',
      ].join('\n'),
    );

    expect(errors).toEqual([]);
    expect(rows.map((r) => r.satisfaction)).toEqual([1, 2, 3, undefined, undefined]);
  });

  it('어쩔 수 없어요 만족도를 읽는다', () => {
    const { rows, errors } = parseTransactionsCsv([headerWithSatisfaction, '2026-11-01,지출,교통,1450,지하철,어쩔 수 없어요'].join('\n'));

    expect(errors).toEqual([]);
    expect(rows[0].satisfaction).toBe(4);
  });

  it('알 수 없는 만족도 이름과 수입의 만족도는 행 번호와 함께 거부한다', () => {
    const { rows, errors } = parseTransactionsCsv(
      [headerWithSatisfaction, '2026-11-01,지출,식비,5000,,최고예요', '2026-11-02,수입,급여,5000,,만족해요'].join('\n'),
    );

    expect(rows).toEqual([]);
    expect(errors[0]).toContain('2행');
    expect(errors[0]).toContain('만족도');
    expect(errors[1]).toContain('3행');
    expect(errors[1]).toContain('수입');
  });

  it('만족도 열이 없는 헤더인데 6번째 열이 있으면 거부한다', () => {
    expect(parseTransactionsCsv(`${header}\n2026-11-01,지출,식비,5000,메모,만족해요\n`).errors[0]).toContain('열 개수');
  });

  it('헤더가 다르면 거부한다', () => {
    expect(parseTransactionsCsv('a,b,c\n1,2,3').errors[0]).toContain('내보낸 CSV가 아닙니다');
    expect(parseTransactionsCsv('').errors).toEqual(['파일이 비어 있습니다.']);
  });

  it('헤더만 있으면 가져올 내역이 없다고 알린다', () => {
    expect(parseTransactionsCsv(`${header}\n`).errors).toEqual(['가져올 내역이 없습니다.']);
  });

  it('행별 오류를 행 번호와 함께 모은다', () => {
    const { rows, errors } = parseTransactionsCsv(
      [
        header,
        '2026-11-01,지출,식비,5000,정상',
        '2026-02-30,지출,식비,5000,',
        '2026-11-02,기타,식비,5000,',
        '2026-11-03,지출,식비,0,',
        '2026-11-04,지출, ,5000,',
        '2026-11-05,지출',
      ].join('\n'),
    );
    expect(rows).toHaveLength(1);
    expect(errors).toEqual([
      expect.stringMatching(/^3행: 날짜/),
      expect.stringMatching(/^4행: 유형/),
      expect.stringMatching(/^5행: 금액/),
      expect.stringMatching(/^6행: 카테고리/),
      expect.stringMatching(/^7행: 열 개수/),
    ]);
  });

  it('오류가 많으면 앞의 5개만 보여주고 나머지 개수를 알린다', () => {
    const bad = Array.from({ length: 8 }, () => '잘못된날짜,지출,식비,5000,');
    const { errors } = parseTransactionsCsv([header, ...bad].join('\n'));
    expect(errors).toHaveLength(6);
    expect(errors[5]).toBe('그 밖에 3개 행에 오류가 더 있습니다.');
  });

  it('따옴표가 닫히지 않은 파일은 오류로 돌려준다', () => {
    expect(parseTransactionsCsv(`${header}\n2026-11-01,지출,"식비,5000,`).errors[0]).toContain('따옴표');
  });
  describe('미래 날짜', () => {
    const header = '날짜,유형,카테고리,금액,메모,만족도';
    const today = '2026-11-20';

    it('오늘 이후 날짜는 행 번호와 함께 거부한다', () => {
      const { rows, errors } = parseTransactionsCsv([header, '2026-11-19,지출,식비,5000,,', '2026-11-21,지출,식비,5000,,', '2027-01-01,수입,급여,5000,,'].join('\n'), today);

      expect(rows.map((r) => r.occurredAt)).toEqual(['2026-11-19']);
      expect(errors).toEqual(['3행: 오늘(2026-11-20) 이후 날짜는 가져올 수 없습니다.', '4행: 오늘(2026-11-20) 이후 날짜는 가져올 수 없습니다.']);
    });

    it('오늘 날짜와 과거 날짜는 가져온다', () => {
      const { rows, errors } = parseTransactionsCsv([header, '2026-11-20,지출,식비,5000,,', '2020-01-01,지출,식비,3000,,'].join('\n'), today);

      expect(errors).toEqual([]);
      expect(rows).toHaveLength(2);
    });

    it('오늘을 주지 않으면 기기의 오늘 날짜를 기준으로 한다', () => {
      const { errors } = parseTransactionsCsv([header, '2999-12-31,지출,식비,5000,,'].join('\n'));

      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain('2행');
      expect(errors[0]).toContain('이후 날짜');
    });

    it('미래 날짜가 하나라도 있으면 전체를 거부해야 하므로 오류가 남는다', () => {
      const { errors } = parseTransactionsCsv([header, '2026-11-01,지출,식비,5000,,', '2026-12-25,지출,식비,5000,,'].join('\n'), today);

      expect(errors).toHaveLength(1);
    });
  });
});
