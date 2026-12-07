import { backupToCsv, CSV_BOM, csvCell, parseBackupCsv, parseCsv, parseTransactionsCsv, transactionsToCsv, unescapeCsvText } from '@/lib/csv';
import type { Subscription, SubscriptionBackup, Transaction } from '@/types/domain';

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

const sub = (overrides: Partial<Subscription> = {}): Subscription => ({
  id: 1,
  name: '넷플릭스',
  amount: 17000,
  billingDay: 5,
  category: '구독',
  isActive: true,
  createdAt: '2026-03-12 04:30:00',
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

describe('backupToCsv', () => {
  it('고정지출이 없으면 내역만 담아 예전 형식과 같다', () => {
    expect(backupToCsv([tx({})], [])).toBe(transactionsToCsv([tx({})]));
  });

  it('고정지출이 있으면 내역 표 아래 빈 줄 뒤에 [고정지출] 구역을 붙인다', () => {
    const csv = backupToCsv([tx({ memo: '점심' })], [sub(), sub({ id: 2, name: '월세', amount: 500000, billingDay: 1, category: '주거·공과금', isActive: false, createdAt: '2026-01-03 00:00:00' })]);

    expect(csv).toBe(
      [
        '날짜,유형,카테고리,금액,메모,만족도',
        '2026-11-01,지출,식비,5000,점심,',
        '',
        '[고정지출]',
        '이름,금액,결제일,카테고리,상태,등록일',
        '넷플릭스,17000,5,구독,사용 중,2026-03-12',
        '월세,500000,1,주거·공과금,해지됨,2026-01-03',
        '',
      ].join('\r\n'),
    );
  });

  it('내역이 없어도 고정지출 구역은 붙는다', () => {
    const csv = backupToCsv([], [sub()]);

    expect(csv.startsWith('날짜,유형,카테고리,금액,메모,만족도\r\n\r\n[고정지출]\r\n')).toBe(true);
  });

  it('이름·카테고리의 특수문자와 수식 시작 문자를 이스케이프한다', () => {
    const csv = backupToCsv([], [sub({ name: '=SUM(A1), "특별"', category: '+기타' })]);

    expect(csv).toContain('\'=SUM(A1), ""특별""');
    expect(csv).toContain("'+기타");
  });
});

describe('parseBackupCsv', () => {
  const today = '2026-12-07';
  const txHeader = '날짜,유형,카테고리,금액,메모,만족도';
  const subHeader = '이름,금액,결제일,카테고리,상태,등록일';
  const file = (subRows: string[], txRows: string[] = ['2026-11-01,지출,식비,5000,,']) => [txHeader, ...txRows, '', '[고정지출]', subHeader, ...subRows, ''].join('\r\n');

  it('내역과 고정지출을 함께 내보내고 되돌린다 (왕복, 등록일과 상태 유지)', () => {
    const subs = [
      sub(),
      sub({ id: 2, name: '=월세, "집"', amount: 500000, billingDay: 31, category: '+주거', isActive: false, createdAt: '2026-01-03 00:00:00' }),
    ];
    const { rows, subscriptions, errors } = parseBackupCsv(CSV_BOM + backupToCsv([tx({ memo: '점심' })], subs), today);

    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(subscriptions).toEqual<SubscriptionBackup[]>([
      { name: '넷플릭스', amount: 17000, billingDay: 5, category: '구독', isActive: true, createdAt: '2026-03-12' },
      { name: '=월세, "집"', amount: 500000, billingDay: 31, category: '+주거', isActive: false, createdAt: '2026-01-03' },
    ]);
  });

  it('고정지출 구역이 없는 예전 파일도 읽는다', () => {
    const { rows, subscriptions, errors } = parseBackupCsv(transactionsToCsv([tx({})]), today);

    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(subscriptions).toEqual([]);
  });

  it('내역이 없고 고정지출만 있는 파일도 가져올 수 있다', () => {
    const { rows, subscriptions, errors } = parseBackupCsv(backupToCsv([], [sub()]), today);

    expect(errors).toEqual([]);
    expect(rows).toEqual([]);
    expect(subscriptions).toHaveLength(1);
  });

  it('고정지출 구역에 헤더만 있으면 고정지출 없이 내역만 가져온다', () => {
    const { rows, subscriptions, errors } = parseBackupCsv(file([]), today);

    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(subscriptions).toEqual([]);
  });

  it('내역도 고정지출도 없으면 가져올 내역이 없다고 알린다', () => {
    expect(parseBackupCsv([txHeader, '', '[고정지출]', subHeader].join('\r\n'), today).errors).toEqual(['가져올 내역이 없습니다.']);
  });

  it('등록일이 이번 달 안이면 오늘보다 며칠 뒤여도 가져온다 (UTC 날짜 차이 허용)', () => {
    const { subscriptions, errors } = parseBackupCsv(file(['넷플릭스,17000,5,구독,사용 중,2026-12-08']), today);

    expect(errors).toEqual([]);
    expect(subscriptions[0].createdAt).toBe('2026-12-08');
  });

  it('카테고리가 비어 있으면 구독으로 가져온다', () => {
    expect(parseBackupCsv(file(['넷플릭스,17000,5,,사용 중,2026-03-12']), today).subscriptions[0].category).toBe('구독');
  });

  it('고정지출 구역의 헤더가 맞지 않으면 거부한다', () => {
    const wrongHeader = [txHeader, '2026-11-01,지출,식비,5000,,', '', '[고정지출]', '이름,금액,결제일', '넷플릭스,17000,5'].join('\r\n');

    expect(parseBackupCsv(wrongHeader, today).errors[0]).toContain('고정지출 구역의 첫 줄은');
    expect(parseBackupCsv([txHeader, '2026-11-01,지출,식비,5000,,', '', '[고정지출]'].join('\r\n'), today).errors[0]).toContain('고정지출 구역의 첫 줄은');
  });

  it('고정지출 행의 오류는 "고정지출 N행"으로 알린다', () => {
    const cases: [string, string][] = [
      ['넷플릭스,17000,5,구독,사용 중', '열 개수'],
      ['넷플릭스,0,5,구독,사용 중,2026-03-12', '금액'],
      ['넷플릭스,17000,0,구독,사용 중,2026-03-12', '결제일'],
      ['넷플릭스,17000,32,구독,사용 중,2026-03-12', '결제일'],
      ['넷플릭스,17000,오일,구독,사용 중,2026-03-12', '결제일'],
      [',17000,5,구독,사용 중,2026-03-12', '이름'],
      ['넷플릭스,17000,5,구독,쉬는 중,2026-03-12', '상태'],
      ['넷플릭스,17000,5,구독,사용 중,2026-02-30', '등록일'],
      ['넷플릭스,17000,5,구독,사용 중,2027-01-01', '이번 달 이후'],
    ];
    for (const [row, keyword] of cases) {
      const { subscriptions, errors } = parseBackupCsv(file([row]), today);

      expect(subscriptions).toEqual([]);
      expect(errors[0]).toContain('고정지출 2행');
      expect(errors[0]).toContain(keyword);
    }
  });

  it('내역 행과 고정지출 행의 오류를 함께 알리고 오류가 많으면 줄여서 알린다', () => {
    const badRows = Array.from({ length: 4 }, () => '넷플릭스,0,5,구독,사용 중,2026-03-12');
    const { errors } = parseBackupCsv(file(badRows, ['2026-11-01,지출,식비,0,,', '2026-11-02,지출,식비,0,,', '2026-11-03,지출,식비,0,,']), today);

    expect(errors).toHaveLength(6);
    expect(errors[0]).toContain('2행');
    expect(errors[3]).toContain('고정지출 2행');
    expect(errors[5]).toBe('그 밖에 2개 행에 오류가 더 있습니다.');
  });

  it('내역 행의 오류 행 번호는 고정지출 구역의 영향을 받지 않는다', () => {
    const { errors } = parseBackupCsv(file(['넷플릭스,17000,5,구독,사용 중,2026-03-12'], ['2026-11-01,지출,식비,5000,,', '2026-11-02,지출,식비,0,,']), today);

    expect(errors).toEqual(['3행: 금액은 1원 이상의 정수여야 합니다.']);
  });

  it('parseTransactionsCsv는 고정지출 구역을 무시하고 내역만 돌려준다', () => {
    const { rows, errors } = parseTransactionsCsv(backupToCsv([tx({})], [sub()]), today);

    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
  });
});
