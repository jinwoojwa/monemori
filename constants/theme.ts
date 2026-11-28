/** 앱 전체 디자인 토큰. 따뜻한 아이보리 배경 + 모카 강조 + 채도를 낮춘 수입/지출 색. 색상 하드코딩 대신 여기서 가져다 쓴다. */
export const colors = {
  background: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceMuted: '#F3EEE6',
  border: '#EDE7DD',
  borderStrong: '#DDD5C8',

  text: '#2B2724',
  textStrong: '#4A433D',
  textMuted: '#8A8178',
  textSubtle: '#B0A89D',

  /** 강조색(모카). 잔액 카드, 활성 탭, 링크 */
  primary: '#5B4636',
  onPrimary: '#FAF7F2',
  onPrimaryMuted: 'rgba(250, 247, 242, 0.72)',

  /** 수입·지출 구분용. 큰 면에는 쓰지 않고 작은 점, 삭제 같은 경고 글자에만 쓴다. */
  income: '#4F8A6B',
  /** 수입 금액 글자색. 흰 배경에서 대비 약 5.4:1을 맞추려고 점·아이콘용 income보다 조금 진하다. */
  incomeText: '#3F7556',
  expense: '#C4574B',

  /** 차트: 지출은 모카(primary), 수입은 연한 샌드 */
  chartIncome: '#D9C7AE',
  /** 카테고리 도넛: 모카 계열 명도 5단계(진한 순). 그 밖의 카테고리는 회색(chartCategoryOther)으로 묶는다. */
  chartCategory: ['#5B4636', '#7D6451', '#9E8470', '#BFA891', '#DCCDB9'],
  chartCategoryOther: '#CFCAC3',

} as const;

export const radius = {
  card: 20,
  pill: 999,
} as const;
