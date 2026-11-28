import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Alert, Keyboard, LayoutAnimation, StyleSheet } from 'react-native';
import TransactionsScreen from '@/src/app/(tabs)/transactions';
import { initializeDatabase } from '@/lib/database';
import { colors, radius } from '@/constants/theme';
import { currentMonth, formatMonthLabel, shiftMonth, yearOf } from '@/lib/month';
import { KEYBOARD_HIDE_MAX_DURATION } from '@/lib/useKeyboardHeight';
import { daysAgoString, formatDateLabel, todayString } from '@/lib/date';
import { addTransaction, listTransactions } from '@/lib/repositories';
import { clearAllTables } from '@/lib/testing/resetTables';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => require('@/lib/testing/fakeSqlite').createFakeDatabase(),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

beforeAll(initializeDatabase);
beforeEach(clearAllTables);
afterEach(() => jest.restoreAllMocks());

describe('내역 화면', () => {
  // 화면은 기본으로 이번 달 내역만 보여 주므로 날짜를 이번 달 기준으로 만든다.
  const month = currentMonth();
  const openAdd = async () => fireEvent.press(await screen.findByLabelText('내역 추가'));
  const form = () => within(screen.getByTestId('transaction-form'));
  // 카테고리는 필드를 눌러 시트에서 고른다.
  const openCategorySheet = async () => fireEvent.press(screen.getByTestId('category-field'));
  const pickCategory = async (name: string) => {
    await openCategorySheet();
    await fireEvent.press(screen.getByLabelText(`${name} 카테고리 선택`));
  };
  // 날짜는 필드를 눌러 달력 시트에서 고른다. 달력은 선택한 날짜(기본 오늘)의 달에서 시작한다.
  const pickDay = async (date: string) => {
    const [year, mon, day] = date.split('-').map(Number);
    await fireEvent.press(screen.getByTestId('date-field'));
    await fireEvent.press(screen.getByLabelText(`${year}년 ${mon}월 ${day}일`));
  };
  const categoryFieldText = () => within(screen.getByTestId('category-field'));

  it('+ 버튼으로 모달을 열어 지출을 저장하면 모달이 닫히고 목록에 나타난다', async () => {
    await render(<TransactionsScreen />);
    expect(screen.queryByPlaceholderText('금액을 입력하세요')).toBeNull();

    await openAdd();
    expect(screen.getByText('기록하기')).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '12,000');
    await pickCategory('식비');
    await pickDay(`${month}-01`);
    await fireEvent.press(screen.getByText('저장'));

    expect(await screen.findByText(`${month}-01`)).toBeTruthy();
    expect(screen.getByText('-12,000원')).toBeTruthy();
    expect(screen.queryByPlaceholderText('금액을 입력하세요')).toBeNull();
    const [saved] = await listTransactions();
    expect(saved).toMatchObject({ amount: 12000, type: 'expense', category: '식비' });
  });

  it('금액을 입력하면 천 단위 쉼표가 자동으로 붙고 숫자가 아닌 글자는 무시된다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();
    const input = () => screen.getByPlaceholderText('금액을 입력하세요');

    await fireEvent.changeText(input(), '50000');
    expect(input().props.value).toBe('50,000');

    await fireEvent.changeText(input(), '50,000원');
    expect(input().props.value).toBe('50,000');

    await fireEvent.changeText(input(), '1234567');
    expect(input().props.value).toBe('1,234,567');

    await fireEvent.changeText(input(), '');
    expect(input().props.value).toBe('');
  });

  it('쉼표가 붙은 금액으로 저장해도 정수 금액으로 저장된다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '50000');
    await fireEvent.press(screen.getByText('저장'));

    await waitFor(async () => expect(await listTransactions()).toHaveLength(1));
    expect((await listTransactions())[0].amount).toBe(50000);
  });

  it('모달을 닫으면 아무것도 저장하지 않고, 다시 열면 빈 폼이다', async () => {
    await render(<TransactionsScreen />);

    await openAdd();
    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '9,000');
    await fireEvent.press(screen.getByLabelText('닫기'));
    expect(screen.queryByPlaceholderText('금액을 입력하세요')).toBeNull();
    expect(await listTransactions()).toHaveLength(0);

    await openAdd();
    expect(screen.getByPlaceholderText('금액을 입력하세요').props.value).toBe('');
  });

  it('금액이 비어 있으면 저장하지 않고 오류 Alert를 띄우며 모달은 열려 있다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<TransactionsScreen />);

    await openAdd();
    await fireEvent.press(screen.getByText('저장'));

    expect(alert).toHaveBeenCalledWith('입력을 확인해 주세요', expect.stringContaining('금액'));
    expect(await listTransactions()).toHaveLength(0);
    expect(screen.getByPlaceholderText('금액을 입력하세요')).toBeTruthy();
  });

  it('항목을 누르면 값이 채워진 수정 모달이 열리고, 수정하면 반영되며 삭제 버튼이 보인다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await render(<TransactionsScreen />);

    // 카테고리 이름은 필터 칩에도 있으므로 목록 항목에만 있는 날짜 텍스트를 누른다
    await fireEvent.press(await screen.findByText(`${month}-03`));
    expect(screen.getByText('기록 수정')).toBeTruthy();
    expect(screen.getByPlaceholderText('금액을 입력하세요').props.value).toBe('5,000');
    expect(screen.getByText('삭제')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '7000');
    await fireEvent.press(screen.getByText('수정 완료'));

    expect(await screen.findByText('-7,000원')).toBeTruthy();
    expect(screen.queryByText('기록 수정')).toBeNull();
    expect((await listTransactions())[0].amount).toBe(7000);
  });

  it('추가 모달에는 삭제 버튼이 없다', async () => {
    await render(<TransactionsScreen />);

    await openAdd();

    expect(screen.queryByText('삭제')).toBeNull();
  });

  it('수정 모달의 삭제는 확인 Alert에서 삭제를 눌러야 실행되고 모달이 닫힌다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<TransactionsScreen />);

    await fireEvent.press(await screen.findByText(`${month}-03`));
    await fireEvent.press(screen.getByText('삭제'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.calls[0][0]).toBe('내역 삭제');
    expect(alert.mock.calls[0][1]).toBe('‘교통’ 5,000원 내역을 삭제할까요?\n삭제하면 되돌릴 수 없어요.');
    expect(await listTransactions()).toHaveLength(1);

    const buttons = alert.mock.calls[0][2] ?? [];
    await buttons.find((b) => b.text === '삭제')?.onPress?.();

    await waitFor(async () => expect(await listTransactions()).toHaveLength(0));
    expect(await screen.findByText('해당 달에 수입•지출 내역이 없습니다.')).toBeTruthy();
    expect(screen.queryByText('기록 수정')).toBeNull();
  });

  it('항목을 길게 누르면 삭제 확인 Alert가 뜨고 확인하면 지워진다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<TransactionsScreen />);

    await fireEvent(await screen.findByText(`${month}-03`), 'longPress');
    expect(alert).toHaveBeenCalledTimes(1);
    // 목록에서 길게 눌러도 같은 문구가 뜬다.
    expect(alert.mock.calls[0][1]).toBe('‘교통’ 5,000원 내역을 삭제할까요?\n삭제하면 되돌릴 수 없어요.');
    expect(await listTransactions()).toHaveLength(1);

    const buttons = alert.mock.calls[0][2] ?? [];
    await buttons.find((b) => b.text === '삭제')?.onPress?.();

    await waitFor(async () => expect(await listTransactions()).toHaveLength(0));
  });

  it('유형 필터로 지출만 볼 수 있다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await addTransaction({ amount: 2000000, type: 'income', category: '급여', occurredAt: `${month}-01` });
    await render(<TransactionsScreen />);
    expect(await screen.findByText(`${month}-01`)).toBeTruthy();

    // 모달이 닫혀 있으므로 '지출'은 필터 칩 하나뿐이다
    await fireEvent.press(screen.getByText('지출'));

    await waitFor(() => expect(screen.queryByText(`${month}-01`)).toBeNull());
    expect(screen.getByText(`${month}-03`)).toBeTruthy();
  });

  it('카테고리는 입력창 없이 한 줄 선택 필드로 고르고, 기본값은 식비다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    expect(screen.queryByPlaceholderText('카테고리')).toBeNull();
    expect(categoryFieldText().getByText('식비')).toBeTruthy();
    expect(categoryFieldText().getByText('›')).toBeTruthy();
    // 시트를 열기 전에는 카테고리 목록이 폼에 펼쳐져 있지 않다.
    expect(screen.queryByTestId('category-picker')).toBeNull();
    expect(screen.queryByLabelText('교통 카테고리 선택')).toBeNull();
  });

  it('필드를 누르면 지출 카테고리 격자 시트가 열리고, 고르면 닫히며 필드에 반영된다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();
    const selected = (name: string) => screen.getByLabelText(`${name} 카테고리 선택`).props.accessibilityState.selected;

    await openCategorySheet();
    expect(screen.getByTestId('category-picker')).toBeTruthy();
    expect(selected('식비')).toBe(true);
    expect(selected('교통')).toBe(false);
    expect(screen.queryByLabelText('급여 카테고리 선택')).toBeNull();

    await fireEvent.press(screen.getByLabelText('교통 카테고리 선택'));

    expect(screen.queryByTestId('category-picker')).toBeNull();
    expect(categoryFieldText().getByText('교통')).toBeTruthy();
  });

  it('시트 배경을 누르면 선택을 바꾸지 않고 닫힌다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    await openCategorySheet();
    await fireEvent.press(screen.getByLabelText('카테고리 선택 닫기'));

    expect(screen.queryByTestId('category-picker')).toBeNull();
    expect(categoryFieldText().getByText('식비')).toBeTruthy();
  });

  it('수입으로 바꾸면 필드가 첫 수입 카테고리가 되고 시트에는 수입 카테고리가 나온다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    // '수입'은 모달의 알약과 목록 필터 칩에 모두 있어 모달 안에서 찾는다.
    await fireEvent.press(form().getByText('수입'));
    expect(categoryFieldText().getByText('급여')).toBeTruthy();

    await openCategorySheet();
    expect(screen.getByLabelText('용돈 카테고리 선택')).toBeTruthy();
    expect(screen.queryByLabelText('교통 카테고리 선택')).toBeNull();
  });

  it('지출/수입 선택은 알약 버튼이고 선택된 쪽이 강조된다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();
    const pill = (label: string) => form().getByText(label).parent!;
    const fill = (label: string) => StyleSheet.flatten(pill(label).props.style).backgroundColor;

    expect(StyleSheet.flatten(pill('지출').props.style).borderRadius).toBe(radius.pill);
    expect(fill('지출')).toBe(colors.primary);
    expect(fill('수입')).not.toBe(colors.primary);

    await fireEvent.press(form().getByText('수입'));
    expect(fill('수입')).toBe(colors.primary);
    expect(fill('지출')).not.toBe(colors.primary);
  });

  it('유형을 바꿔 수입으로 저장하면 수입 카테고리로 저장된다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    await fireEvent.press(form().getByText('수입'));
    await pickCategory('용돈');
    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '50,000');
    await fireEvent.press(screen.getByText('저장'));

    await waitFor(async () => expect(await listTransactions()).toHaveLength(1));
    expect((await listTransactions())[0]).toMatchObject({ type: 'income', category: '용돈', amount: 50000 });
  });

  it('모달 헤더는 가운데 정렬된 "기록하기"/"기록 수정" 글자와 원형 닫기 버튼이며 그랩 핸들은 없다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await render(<TransactionsScreen />);

    await openAdd();
    expect(StyleSheet.flatten(screen.getByText('기록하기').props.style)).toMatchObject({ textAlign: 'center', fontSize: 18 });
    expect(screen.queryByTestId('grab-handle')).toBeNull();
    expect(StyleSheet.flatten(screen.getByLabelText('닫기').props.style)).toMatchObject({ width: 32, height: 32, borderRadius: 16 });

    await fireEvent.press(screen.getByLabelText('닫기'));
    await fireEvent.press(await screen.findByText(`${month}-03`));
    expect(screen.getByText('기록 수정')).toBeTruthy();
    expect(screen.queryByText('기록하기')).toBeNull();
  });

  it('입력창은 높이가 고정돼 있어 글자를 입력해도 높이가 달라지지 않고, 금액 칸에 안내 문구가 있다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    const amountHeight = () => StyleSheet.flatten(screen.getByTestId('amount-field').props.style).height;
    const before = amountHeight();
    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '12,345');

    expect(before).toBe(48);
    expect(amountHeight()).toBe(before);
    // 금액 칸의 글자 입력부는 위아래 여백이 없어 입력 전후 글꼴 높이가 입력창 높이에 영향을 주지 않는다.
    expect(StyleSheet.flatten(screen.getByPlaceholderText('금액을 입력하세요').props.style).paddingVertical).toBe(0);
    // 날짜 필드와 메모 입력창도 같은 높이다.
    expect(StyleSheet.flatten(screen.getByTestId('date-field').props.style).height).toBe(before);
    expect(StyleSheet.flatten(screen.getByPlaceholderText('메모 (선택)').props.style).height).toBe(before);
    expect(screen.getByPlaceholderText('금액을 입력하세요').props.placeholderTextColor).toBe(colors.textSubtle);
  });

  it('금액 입력창 오른쪽에 단위 "원"이 붙고 입력값에는 포함되지 않는다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    expect(form().getByText('원', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '5000');

    expect(screen.getByPlaceholderText('금액을 입력하세요').props.value).toBe('5,000');
  });

  it('날짜 입력창은 없고, 필드에 요일이 붙은 날짜가 보이며 기본값은 오늘이다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    expect(screen.queryByPlaceholderText('날짜 (YYYY-MM-DD)')).toBeNull();
    expect(within(screen.getByTestId('date-field')).getByText(formatDateLabel(todayString()))).toBeTruthy();
    expect(formatDateLabel(todayString())).toMatch(/^\d{4}년 \d{1,2}월 \d{1,2}일 \([일월화수목금토]\)$/);
  });

  it('오늘·어제·그제 빠른 선택 칩으로 날짜를 고르고 선택된 칩이 표시된다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();
    const isSelected = (label: string) => screen.getByLabelText(`${label}로 날짜 선택`).props.accessibilityState.selected;

    expect(isSelected('오늘')).toBe(true);
    await fireEvent.press(screen.getByLabelText('어제로 날짜 선택'));
    expect(isSelected('어제')).toBe(true);
    expect(isSelected('오늘')).toBe(false);
    expect(within(screen.getByTestId('date-field')).getByText(formatDateLabel(daysAgoString(1)))).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('그제로 날짜 선택'));
    expect(within(screen.getByTestId('date-field')).getByText(formatDateLabel(daysAgoString(2)))).toBeTruthy();
  });

  it('빠른 선택 칩으로 고른 날짜로 저장된다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    await fireEvent.press(screen.getByLabelText('그제로 날짜 선택'));
    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '3000');
    await fireEvent.press(screen.getByText('저장'));

    await waitFor(async () => expect(await listTransactions()).toHaveLength(1));
    expect((await listTransactions())[0].occurredAt).toBe(daysAgoString(2));
  });

  it('날짜 필드를 누르면 달력 시트가 열리고, 날짜를 고르면 닫히며 필드에 반영되고 그 날짜로 저장된다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();
    const [year, mon] = todayString().split('-').map(Number);
    const target = `${year}-${String(mon).padStart(2, '0')}-01`;

    await fireEvent.press(screen.getByTestId('date-field'));
    expect(screen.getByTestId('date-picker')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(`${year}년 ${mon}월 1일`));

    expect(screen.queryByTestId('date-picker')).toBeNull();
    expect(within(screen.getByTestId('date-field')).getByText(formatDateLabel(target))).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '1000');
    await fireEvent.press(screen.getByText('저장'));

    await waitFor(async () => expect(await listTransactions()).toHaveLength(1));
    expect((await listTransactions())[0].occurredAt).toBe(target);
  });

  it('수정 모달은 기존 날짜가 필드에 표시된다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await render(<TransactionsScreen />);

    await fireEvent.press(await screen.findByText(`${month}-03`));

    expect(within(screen.getByTestId('date-field')).getByText(formatDateLabel(`${month}-03`))).toBeTruthy();
  });

  describe('키보드와 하단 저장 영역', () => {
    const keyboardEvent = (height: number, screenY = 700, duration = 250) => ({ endCoordinates: { height, screenY }, duration });

    async function setupKeyboard() {
      const handlers: Record<string, (e: unknown) => void> = {};
      jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, handler: (e: unknown) => void) => {
        handlers[event] = handler;
        return { remove: jest.fn() };
      }) as never);
      const layout = jest.spyOn(LayoutAnimation, 'configureNext').mockImplementation(() => undefined);
      await render(<TransactionsScreen />);
      await openAdd();
      return { handlers, layout, footer: () => StyleSheet.flatten(screen.getByTestId('form-footer').props.style) };
    }

    it('키보드가 올라오면 키보드 높이만큼 위로 올라가고 내려가면 원래대로 돌아온다', async () => {
      const { handlers, footer } = await setupKeyboard();
      expect(footer()).toMatchObject({ marginBottom: 0, paddingBottom: 28 });

      await act(async () => handlers.keyboardWillShow(keyboardEvent(300)));
      expect(footer()).toMatchObject({ marginBottom: 300, paddingBottom: 12 });

      await act(async () => handlers.keyboardWillChangeFrame(keyboardEvent(340)));
      expect(footer().marginBottom).toBe(340);

      await act(async () => handlers.keyboardWillHide(keyboardEvent(0)));
      expect(footer()).toMatchObject({ marginBottom: 0, paddingBottom: 28 });
    });

    it('내려갈 때는 짧은 시간으로 내리고, 올라올 때는 키보드 시간·곡선을 따른다', async () => {
      const { handlers, layout } = await setupKeyboard();

      await act(async () => handlers.keyboardWillShow(keyboardEvent(300, 700, 400)));
      expect(layout).toHaveBeenLastCalledWith({ duration: 400, update: { type: 'keyboard' } });

      // 키보드가 보내는 지속 시간이 길어도 내려갈 때는 상한(180ms)을 넘기지 않는다.
      await act(async () => handlers.keyboardWillHide(keyboardEvent(0, 5000, 600)));
      expect(layout).toHaveBeenLastCalledWith({ duration: KEYBOARD_HIDE_MAX_DURATION, update: { type: 'easeOut' } });
    });

    it('키보드가 내려가는 중의 프레임 변화는 무시해 다시 올라가지 않는다', async () => {
      const { handlers, footer } = await setupKeyboard();
      await act(async () => handlers.keyboardWillShow(keyboardEvent(300)));

      // 내려가는 동안 높이는 그대로인데 화면 아래(화면 높이 이상)로 이동하는 프레임 변화 이벤트가 온다.
      await act(async () => handlers.keyboardWillHide(keyboardEvent(0)));
      await act(async () => handlers.keyboardWillChangeFrame(keyboardEvent(300, 5000)));

      expect(footer().marginBottom).toBe(0);
    });
  });

  it('이미 미래 날짜인 내역은 수정 저장할 때 막고 안내한다', async () => {
    // 오늘만 2026-06-15로 고정한다(Date만 가짜로 바꾼다).
    jest.useFakeTimers({
      now: new Date(2026, 5, 15),
      doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'performance', 'hrtime'],
    });
    try {
      await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: '2026-06-20' });
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await render(<TransactionsScreen />);

      await fireEvent.press(await screen.findByText('2026-06-20'));
      await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '7000');
      await fireEvent.press(screen.getByText('수정 완료'));

      expect(alert).toHaveBeenCalledWith('입력을 확인해 주세요', expect.stringContaining('미래 날짜'));
      expect((await listTransactions())[0].amount).toBe(5000);
      // 날짜를 오늘 이전으로 바꾸면 저장된다.
      await fireEvent.press(screen.getByLabelText('어제로 날짜 선택'));
      await fireEvent.press(screen.getByText('수정 완료'));
      await waitFor(async () => expect((await listTransactions())[0].amount).toBe(7000));
      expect((await listTransactions())[0].occurredAt).toBe('2026-06-14');
    } finally {
      jest.useRealTimers();
    }
  });

  it('입력 항목 사이에 넉넉한 간격이 있고, 한 묶음인 항목은 안쪽 간격이 더 작다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    const formGap = StyleSheet.flatten(screen.getByTestId('form-scroll').props.contentContainerStyle).gap;
    const dateGroupGap = StyleSheet.flatten(screen.getByTestId('date-field').parent!.props.style).gap;

    // 항목 사이 간격은 예전(12)보다 넓다.
    expect(formGap).toBeGreaterThan(12);
    // 날짜 칩과 날짜 필드는 한 묶음이라 항목 사이 간격보다 가깝다.
    expect(dateGroupGap).toBeLessThan(formGap);
  });

  describe('지출 만족도', () => {
    // 알약은 "만족도 ○○ 선택", 목록의 표정 표시는 "만족도 ○○"라는 접근성 이름을 쓴다.
    const pill = (label: string) => screen.getByLabelText(`만족도 ${label} 선택`);
    const isSelected = (label: string) => pill(label).props.accessibilityState.selected;

    it('지출 기록에는 "이 지출, 어땠나요?" 3개 알약이 있고 기본은 미선택이다', async () => {
      await render(<TransactionsScreen />);
      await openAdd();

      expect(screen.getByText('이 지출, 어땠나요?')).toBeTruthy();
      for (const label of ['아쉬워요', '보통이에요', '만족해요']) expect(isSelected(label)).toBe(false);
    });

    it('알약을 누르면 선택되고 하나만 선택되며, 같은 알약을 다시 누르면 해제된다', async () => {
      await render(<TransactionsScreen />);
      await openAdd();

      await fireEvent.press(pill('아쉬워요'));
      expect(isSelected('아쉬워요')).toBe(true);
      await fireEvent.press(pill('만족해요'));
      expect(isSelected('만족해요')).toBe(true);
      expect(isSelected('아쉬워요')).toBe(false);
      await fireEvent.press(pill('만족해요'));
      expect(isSelected('만족해요')).toBe(false);
    });

    it('수입에는 만족도 영역이 없고, 지출에서 고른 만족도는 수입으로 바꾸면 사라진다', async () => {
      await render(<TransactionsScreen />);
      await openAdd();

      await fireEvent.press(pill('아쉬워요'));
      await fireEvent.press(form().getByText('수입'));
      expect(screen.queryByTestId('satisfaction-section')).toBeNull();

      await fireEvent.press(form().getByText('지출'));
      expect(isSelected('아쉬워요')).toBe(false);
    });

    it('고른 만족도로 저장되고 목록에 표정이 표시된다', async () => {
      await render(<TransactionsScreen />);
      await openAdd();

      await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '20000');
      await fireEvent.press(pill('아쉬워요'));
      await fireEvent.press(screen.getByText('저장'));

      await waitFor(async () => expect(await listTransactions()).toHaveLength(1));
      expect((await listTransactions())[0].satisfaction).toBe(1);
      expect(await screen.findByTestId('satisfaction-1', { includeHiddenElements: true })).toBeTruthy();
    });

    it('어쩔 수 없어요를 고르면 4로 저장되고 목록에 표시된다', async () => {
      await render(<TransactionsScreen />);
      await openAdd();

      await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '1450');
      await fireEvent.press(pill('어쩔 수 없어요'));
      expect(isSelected('어쩔 수 없어요')).toBe(true);
      await fireEvent.press(screen.getByText('저장'));

      await waitFor(async () => expect(await listTransactions()).toHaveLength(1));
      expect((await listTransactions())[0].satisfaction).toBe(4);
      expect(await screen.findByLabelText('만족도 어쩔 수 없어요', { includeHiddenElements: true })).toBeTruthy();
    });

    it('만족도를 고르지 않으면 미평가로 저장되고 표정이 표시되지 않는다', async () => {
      await render(<TransactionsScreen />);
      await openAdd();

      await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '3000');
      await fireEvent.press(screen.getByText('저장'));

      await waitFor(async () => expect(await listTransactions()).toHaveLength(1));
      expect((await listTransactions())[0].satisfaction).toBeNull();
      expect(screen.queryByTestId('satisfaction-1', { includeHiddenElements: true })).toBeNull();
    });

    it('수입은 만족도 없이 저장된다', async () => {
      await render(<TransactionsScreen />);
      await openAdd();

      await fireEvent.press(pill('만족해요'));
      await fireEvent.press(form().getByText('수입'));
      await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '100000');
      await fireEvent.press(screen.getByText('저장'));

      await waitFor(async () => expect(await listTransactions()).toHaveLength(1));
      expect((await listTransactions())[0]).toMatchObject({ type: 'income', satisfaction: null });
    });

    it('수정 모달에서 기존 만족도가 선택돼 있고, 나중에 바꾸거나 해제할 수 있다', async () => {
      await addTransaction({ amount: 20000, type: 'expense', category: '식비', occurredAt: `${month}-03`, satisfaction: 1 });
      await render(<TransactionsScreen />);

      await fireEvent.press(await screen.findByText(`${month}-03`));
      expect(isSelected('아쉬워요')).toBe(true);

      await fireEvent.press(pill('보통이에요'));
      await fireEvent.press(screen.getByText('수정 완료'));
      await waitFor(async () => expect((await listTransactions())[0].satisfaction).toBe(2));

      await fireEvent.press(await screen.findByText(`${month}-03`));
      await fireEvent.press(pill('보통이에요'));
      await fireEvent.press(screen.getByText('수정 완료'));
      await waitFor(async () => expect((await listTransactions())[0].satisfaction).toBeNull());
    });
  });

  it('추가 모달은 금액 칸에 자동으로 포커스되고, 수정 모달은 자동 포커스하지 않는다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await render(<TransactionsScreen />);

    await openAdd();
    expect(screen.getByPlaceholderText('금액을 입력하세요').props.autoFocus).toBe(true);
    await fireEvent.press(screen.getByLabelText('닫기'));

    await fireEvent.press(await screen.findByText(`${month}-03`));
    expect(screen.getByPlaceholderText('금액을 입력하세요').props.autoFocus).toBe(false);
  });

  it('저장 버튼은 스크롤 영역 밖 하단 고정 영역에 있고, 수정 모달에는 삭제 버튼도 함께 있다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await render(<TransactionsScreen />);

    await openAdd();
    // 메모 입력창은 스크롤 영역 안에 있고, 저장 버튼은 스크롤 영역 밖(고정 푸터)에 있다.
    const ancestorTypes = (node: { parent: unknown; type?: unknown } | null) => {
      const types: unknown[] = [];
      for (let current = node?.parent as typeof node; current; current = current.parent as typeof node) types.push(current.type);
      return types;
    };
    expect(ancestorTypes(screen.getByPlaceholderText('메모 (선택)'))).toContain('RCTScrollView');
    expect(ancestorTypes(screen.getByText('저장'))).not.toContain('RCTScrollView');
    expect(screen.queryByText('삭제')).toBeNull();
    await fireEvent.press(screen.getByLabelText('닫기'));

    await fireEvent.press(await screen.findByText(`${month}-03`));
    expect(screen.getByText('수정 완료')).toBeTruthy();
    expect(screen.getByText('삭제')).toBeTruthy();
  });

  it('시트에서 선택된 카테고리는 모카로 채우지 않아 아이콘이 배경에 묻히지 않는다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();
    await openCategorySheet();

    const style = (name: string) => StyleSheet.flatten(screen.getByLabelText(`${name} 카테고리 선택`).props.style);

    // 아이콘 선 색(모카)과 같은 색으로 배경을 채우면 안 된다. 대신 모카 테두리로 선택을 표시한다.
    expect(style('식비').backgroundColor).not.toBe(colors.primary);
    expect(style('식비').borderColor).toBe(colors.primary);
    // 선택하지 않은 항목은 테두리가 투명이라 선택 여부와 무관하게 크기가 같다.
    expect(style('교통').borderWidth).toBe(style('식비').borderWidth);
    expect(style('식비').width).toBe('31.5%');
  });

  it('시트에서 고른 카테고리로 저장하면 목록에 그 카테고리 아이콘이 붙는다', async () => {
    await render(<TransactionsScreen />);
    const hidden = { includeHiddenElements: true };

    await openAdd();
    await pickCategory('카페·간식');
    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '4,800');
    await pickDay(`${month}-01`);
    await fireEvent.press(screen.getByText('저장'));
    await screen.findByText(`${month}-01`);

    expect((await listTransactions())[0].category).toBe('카페·간식');
    // 모달이 닫혀 있으므로 목록 항목의 아이콘만 남는다.
    expect(screen.getAllByTestId('category-icon-expense_cafe', hidden)).toHaveLength(1);
  });

  it('이미 직접 입력된 카테고리(예: 펫) 내역을 수정하면 그 카테고리가 칩으로 함께 보이고 유지된 채 저장된다', async () => {
    await addTransaction({ amount: 30000, type: 'expense', category: '펫', occurredAt: `${month}-11` });
    await render(<TransactionsScreen />);

    await fireEvent.press(await screen.findByText(`${month}-11`));
    expect(categoryFieldText().getByText('펫')).toBeTruthy();
    expect(screen.queryByPlaceholderText('카테고리')).toBeNull();
    await openCategorySheet();
    expect(screen.getByLabelText('펫 카테고리 선택').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByLabelText('카테고리 선택 닫기'));

    await fireEvent.changeText(screen.getByPlaceholderText('금액을 입력하세요'), '35000');
    await fireEvent.press(screen.getByText('수정 완료'));

    await waitFor(async () => expect((await listTransactions())[0].amount).toBe(35000));
    expect((await listTransactions())[0].category).toBe('펫');
  });

  it('유형을 바꿨다가 되돌리면 직접 입력된 카테고리 칩이 다시 나온다', async () => {
    await addTransaction({ amount: 30000, type: 'expense', category: '펫', occurredAt: `${month}-11` });
    await render(<TransactionsScreen />);

    await fireEvent.press(await screen.findByText(`${month}-11`));
    await fireEvent.press(form().getByText('수입'));
    await openCategorySheet();
    expect(screen.queryByLabelText('펫 카테고리 선택')).toBeNull();
    await fireEvent.press(screen.getByLabelText('카테고리 선택 닫기'));

    await fireEvent.press(form().getByText('지출'));
    await openCategorySheet();
    expect(screen.getByLabelText('펫 카테고리 선택')).toBeTruthy();
  });

  it('기본으로 이번 달 내역만 보여주고, 이전 달로 이동하면 그 달 내역이 보인다', async () => {
    const previous = shiftMonth(month, -1);
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await addTransaction({ amount: 7000, type: 'expense', category: '식비', occurredAt: `${previous}-20` });
    await render(<TransactionsScreen />);

    expect(await screen.findByText(`${month}-03`)).toBeTruthy();
    expect(screen.queryByText(`${previous}-20`)).toBeNull();
    expect(screen.getByText(formatMonthLabel(month))).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('이전 달'));

    expect(await screen.findByText(`${previous}-20`)).toBeTruthy();
    expect(screen.queryByText(`${month}-03`)).toBeNull();
    expect(screen.queryByText('이번 달로 이동')).toBeNull();

    await fireEvent.press(screen.getByLabelText('다음 달'));
    expect(await screen.findByText(`${month}-03`)).toBeTruthy();
  });

  it('월 제목을 누르면 월 선택 시트가 열리고, 이전 달을 고르면 그 달 내역이 보이며 기록이 있는 달에 점이 표시된다', async () => {
    const previous = shiftMonth(month, -1);
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await addTransaction({ amount: 7000, type: 'expense', category: '식비', occurredAt: `${previous}-20` });
    await render(<TransactionsScreen />);
    await screen.findByText(`${month}-03`);
    expect(screen.queryByTestId('month-picker')).toBeNull();

    await fireEvent.press(screen.getByLabelText('월 선택 열기'));
    expect(screen.getByTestId('month-picker')).toBeTruthy();
    expect(screen.getByTestId(`month-dot-${month}`)).toBeTruthy();

    // 이전 달이 다른 연도(1월)이면 연도를 먼저 넘긴다.
    if (yearOf(previous) !== yearOf(month)) await fireEvent.press(screen.getByLabelText('이전 연도'));
    await fireEvent.press(screen.getByLabelText(`${yearOf(previous)}년 ${Number(previous.slice(5))}월`));

    expect(await screen.findByText(`${previous}-20`)).toBeTruthy();
    expect(screen.queryByText(`${month}-03`)).toBeNull();
    expect(screen.getByText(formatMonthLabel(previous))).toBeTruthy();
    expect(screen.queryByTestId('month-picker')).toBeNull();
  });

  it('월 제목 아래에 눌러서 고를 수 있다는 은은한 선이 글자와 간격을 두고 있다', async () => {
    await render(<TransactionsScreen />);

    const style = StyleSheet.flatten(screen.getByLabelText('월 선택 열기').props.style);

    expect(style.borderBottomWidth).toBeGreaterThan(0);
    expect(style.paddingBottom).toBeGreaterThan(0);
  });

  it('이번 달에서는 다음 달로 이동할 수 없다', async () => {
    await render(<TransactionsScreen />);

    await fireEvent.press(screen.getByLabelText('다음 달'));

    expect(screen.getByText(formatMonthLabel(month))).toBeTruthy();
  });

  it('목록에서 수입 금액만 색을 입히고 지출은 본문색을 유지한다', async () => {
    await addTransaction({ amount: 3000000, type: 'income', category: '급여', occurredAt: `${month}-01` });
    await addTransaction({ amount: 12000, type: 'expense', category: '식비', occurredAt: `${month}-02` });
    await render(<TransactionsScreen />);

    const color = async (text: string) => StyleSheet.flatten((await screen.findByText(text)).props.style).color;
    expect(await color('+3,000,000원')).toBe(colors.incomeText);
    expect(await color('-12,000원')).toBe(colors.text);
  });

  it('목록 맨 아래에 수정·삭제 방법 안내 문구가 있다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await render(<TransactionsScreen />);

    expect(await screen.findByText('항목을 누르면 수정하거나 삭제할 수 있고, 길게 누르면 바로 삭제가 가능합니다.')).toBeTruthy();
  });

  it('내역이 없으면 수정·삭제 안내 문구를 보여주지 않는다', async () => {
    await render(<TransactionsScreen />);

    await screen.findByText('해당 달에 수입•지출 내역이 없습니다.');
    expect(screen.queryByText(/길게 누르면/)).toBeNull();
  });

  it('월 필터에는 전체 칩이 없고 유형 필터의 전체만 있다', async () => {
    await render(<TransactionsScreen />);

    expect(screen.getAllByText('전체')).toHaveLength(1);
    expect(screen.queryByText('전체 기간')).toBeNull();
  });

  it('빈 상태 문구는 가운데 정렬이고 필터와 간격을 둔다', async () => {
    await render(<TransactionsScreen />);

    const style = StyleSheet.flatten((await screen.findByText('해당 달에 수입•지출 내역이 없습니다.')).props.style);
    expect(style).toMatchObject({ textAlign: 'center' });
    expect(style.marginTop).toBeGreaterThan(0);
  });

  it('해당 달에 내역이 없으면 안내 문구를 보여준다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await render(<TransactionsScreen />);
    await screen.findByText(`${month}-03`);

    await fireEvent.press(screen.getByLabelText('이전 달'));

    expect(await screen.findByText('해당 달에 수입•지출 내역이 없습니다.')).toBeTruthy();
  });

  describe('카테고리 필터', () => {
    const chipLabels = () =>
      within(screen.getByTestId('category-filter')).getAllByText(/.+/).map((node) => node.props.children as string);

    async function seed() {
      for (const [category, type] of [['기타', 'expense'], ['펫', 'expense'], ['교통', 'expense'], ['식비', 'expense'], ['용돈', 'income'], ['급여', 'income']] as const) {
        await addTransaction({ amount: 1000, type, category, occurredAt: `${month}-05` });
      }
    }

    it('전체일 때는 지출·수입 카테고리가 기본 목록 순서로 나오고 직접 입력한 카테고리는 뒤에 온다', async () => {
      await seed();
      await render(<TransactionsScreen />);
      await waitFor(() => expect(chipLabels()).toContain('펫'));

      expect(chipLabels()).toEqual(['모든 카테고리', '식비', '교통', '기타', '급여', '용돈', '펫']);
    });

    it('지출을 고르면 지출 카테고리만, 수입을 고르면 수입 카테고리만 보인다', async () => {
      await seed();
      await render(<TransactionsScreen />);
      await waitFor(() => expect(chipLabels()).toContain('펫'));

      // 유형 필터 칩의 '지출'은 모달이 닫혀 있어 하나뿐이다.
      await fireEvent.press(screen.getByText('지출'));
      await waitFor(() => expect(chipLabels()).not.toContain('급여'));
      expect(chipLabels()).toEqual(['모든 카테고리', '식비', '교통', '기타', '펫']);

      await fireEvent.press(screen.getByText('수입'));
      await waitFor(() => expect(chipLabels()).not.toContain('식비'));
      expect(chipLabels()).toEqual(['모든 카테고리', '급여', '용돈']);
    });

    it('여러 카테고리를 함께 선택해 볼 수 있고, 다시 누르면 해제되며 모든 카테고리를 누르면 선택이 풀린다', async () => {
      await addTransaction({ amount: 1111, type: 'expense', category: '식비', occurredAt: `${month}-05` });
      await addTransaction({ amount: 2222, type: 'expense', category: '교통', occurredAt: `${month}-06` });
      await addTransaction({ amount: 3333, type: 'expense', category: '쇼핑', occurredAt: `${month}-07` });
      await render(<TransactionsScreen />);
      await waitFor(() => expect(chipLabels()).toContain('쇼핑'));
      const chip = (name: string) => within(screen.getByTestId('category-filter')).getByText(name);

      await fireEvent.press(chip('식비'));
      await fireEvent.press(chip('교통'));

      await waitFor(() => expect(screen.queryByText('-3,333원')).toBeNull());
      expect(screen.getByText('-1,111원')).toBeTruthy();
      expect(screen.getByText('-2,222원')).toBeTruthy();

      await fireEvent.press(chip('식비'));
      await waitFor(() => expect(screen.queryByText('-1,111원')).toBeNull());
      expect(screen.getByText('-2,222원')).toBeTruthy();

      await fireEvent.press(chip('모든 카테고리'));
      expect(await screen.findByText('-3,333원')).toBeTruthy();
      expect(screen.getByText('-1,111원')).toBeTruthy();
    });

    it('내역에 쓰지 않은 기본 카테고리는 보이지 않는다', async () => {
      await addTransaction({ amount: 1000, type: 'expense', category: '식비', occurredAt: `${month}-05` });
      await render(<TransactionsScreen />);
      await waitFor(() => expect(chipLabels()).toContain('식비'));

      expect(chipLabels()).toEqual(['모든 카테고리', '식비']);
    });

    it('유형을 바꾸면 이전 유형에서 고른 카테고리 선택이 풀린다', async () => {
      await seed();
      await render(<TransactionsScreen />);
      await waitFor(() => expect(chipLabels()).toContain('급여'));

      // 목록 항목과 이름이 겹치지 않도록 칩 영역 안에서 누른다.
      await fireEvent.press(within(screen.getByTestId('category-filter')).getByText('급여'));
      await waitFor(() => expect(screen.queryByText('-1,000원')).toBeNull());

      await fireEvent.press(screen.getByText('지출'));

      // 선택이 풀려서 지출 내역 전체가 다시 보인다.
      await waitFor(() => expect(screen.getAllByText('-1,000원')).toHaveLength(4));
    });
  });
});
