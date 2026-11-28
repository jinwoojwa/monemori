import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Alert, StyleSheet } from 'react-native';
import SubscriptionsScreen from '@/src/app/(tabs)/subscriptions';
import { initializeDatabase } from '@/lib/database';
import { addSubscription, listSubscriptions, setSubscriptionActive } from '@/lib/repositories';
import { clearAllTables } from '@/lib/testing/resetTables';

// 화면 테스트는 파일당 인메모리 DB 하나를 쓰고 테스트마다 테이블을 비운다.
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => require('@/lib/testing/fakeSqlite').createFakeDatabase(),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

beforeAll(initializeDatabase);
beforeEach(clearAllTables);
afterEach(() => jest.restoreAllMocks());

describe('고정지출 화면', () => {
  // 항목 이름은 "다음 결제" 블록에도 나오므로, 목록의 묶음 안에서만 찾는다.
  const findItem = async (name: string) => within(await screen.findByTestId('fixed-groups')).findByText(name);
  const openAdd = async () => fireEvent.press(await screen.findByLabelText('고정지출 추가'));
  const form = () => within(screen.getByTestId('subscription-form'));
  const pickDay = async (day: number) => {
    await fireEvent.press(screen.getByTestId('billing-day-field'));
    await fireEvent.press(screen.getByLabelText(`매월 ${day}일`));
  };

  it('고정지출이 없으면 빈 상태 문구와 + 버튼 안내를 보여준다', async () => {
    await render(<SubscriptionsScreen />);

    expect(await screen.findByText('등록된 고정지출이 없습니다')).toBeTruthy();
    expect(screen.getByText(/오른쪽 아래 \+ 버튼/)).toBeTruthy();
    expect(screen.queryByText(/길게 누르면/)).toBeNull();
  });

  it('+ 버튼으로 모달을 열어 등록하면 모달이 닫히고 목록에 나타난다', async () => {
    await render(<SubscriptionsScreen />);
    expect(screen.queryByPlaceholderText('이름 (예: 넷플릭스, 통신비)')).toBeNull();

    await openAdd();
    expect(screen.getByText('고정지출 등록')).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스, 통신비)'), '넷플릭스');
    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '17000');
    await pickDay(5);
    await fireEvent.press(screen.getByText('등록'));

    expect(await findItem('넷플릭스')).toBeTruthy();
    expect(screen.getByText('매월 5일')).toBeTruthy();
    // 금액은 항목, 묶음 제목, 위쪽 월 합계에 모두 나오므로 월 합계 영역에서 확인한다.
    expect(within(screen.getByTestId('fixed-summary')).getByText('17,000원')).toBeTruthy();
    expect(screen.queryByPlaceholderText('이름 (예: 넷플릭스, 통신비)')).toBeNull();
    expect(await listSubscriptions()).toHaveLength(1);
  });

  it('금액에 쉼표와 원 단위가 붙고 이름 칸은 자동 포커스, 입력창 높이는 고정이다', async () => {
    await render(<SubscriptionsScreen />);
    await openAdd();

    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '17000');

    expect(screen.getByPlaceholderText('월 금액').props.value).toBe('17,000');
    expect(form().getByText('원', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByPlaceholderText('이름 (예: 넷플릭스, 통신비)').props.autoFocus).toBe(true);
    expect(StyleSheet.flatten(screen.getByPlaceholderText('이름 (예: 넷플릭스, 통신비)').props.style).height).toBe(48);
    expect(StyleSheet.flatten(screen.getByTestId('amount-field').props.style).height).toBe(48);
  });

  it('결제일은 입력창 없이 필드를 눌러 시트에서 고른다', async () => {
    await render(<SubscriptionsScreen />);
    await openAdd();

    expect(screen.queryByPlaceholderText('결제일 (1~31)')).toBeNull();
    expect(within(screen.getByTestId('billing-day-field')).getByText('결제일을 선택하세요')).toBeTruthy();

    await pickDay(25);

    expect(screen.queryByTestId('day-picker')).toBeNull();
    expect(within(screen.getByTestId('billing-day-field')).getByText('매월 25일')).toBeTruthy();
  });

  it('카테고리 기본값은 구독이고 시트에서 지출 카테고리로 바꿀 수 있다', async () => {
    await render(<SubscriptionsScreen />);
    await openAdd();

    expect(within(screen.getByTestId('category-field')).getByText('구독')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('category-field'));
    await fireEvent.press(screen.getByLabelText('통신 카테고리 선택'));
    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스, 통신비)'), '휴대폰');
    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '55000');
    await pickDay(25);
    await fireEvent.press(screen.getByText('등록'));

    await waitFor(async () => expect(await listSubscriptions()).toHaveLength(1));
    expect((await listSubscriptions())[0]).toMatchObject({ name: '휴대폰', category: '통신', billingDay: 25, amount: 55000 });
  });

  it('결제일을 고르지 않으면 저장하지 않고 오류 Alert를 띄우며 모달은 열려 있다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<SubscriptionsScreen />);
    await openAdd();

    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스, 통신비)'), '넷플릭스');
    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '17000');
    await fireEvent.press(screen.getByText('등록'));

    expect(alert).toHaveBeenCalledWith('입력을 확인해 주세요', expect.stringContaining('결제일'));
    expect(await listSubscriptions()).toHaveLength(0);
    expect(screen.getByPlaceholderText('월 금액')).toBeTruthy();
  });

  it('모달을 닫으면 저장하지 않고, 다시 열면 빈 폼이다', async () => {
    await render(<SubscriptionsScreen />);

    await openAdd();
    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스, 통신비)'), '임시');
    await fireEvent.press(screen.getByLabelText('닫기'));
    expect(await listSubscriptions()).toHaveLength(0);

    await openAdd();
    expect(screen.getByPlaceholderText('이름 (예: 넷플릭스, 통신비)').props.value).toBe('');
  });

  it('항목을 누르면 값이 채워진 수정 모달이 열리고 수정하면 반영된다', async () => {
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
    await render(<SubscriptionsScreen />);

    await fireEvent.press(await findItem('넷플릭스'));
    expect(screen.getByText('고정지출 수정')).toBeTruthy();
    expect(screen.getByPlaceholderText('이름 (예: 넷플릭스, 통신비)').props.value).toBe('넷플릭스');
    expect(screen.getByPlaceholderText('월 금액').props.value).toBe('17,000');
    expect(within(screen.getByTestId('billing-day-field')).getByText('매월 5일')).toBeTruthy();
    expect(screen.getByText('삭제')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '19000');
    await fireEvent.press(screen.getByText('수정 완료'));

    expect(await within(await screen.findByTestId('fixed-summary')).findByText('19,000원')).toBeTruthy();
    expect(screen.queryByText('고정지출 수정')).toBeNull();
    expect((await listSubscriptions())[0].amount).toBe(19000);
  });

  it('직접 입력돼 있던 카테고리의 고정지출을 수정해도 그 카테고리가 유지된다', async () => {
    await addSubscription({ name: '펫 보험', amount: 20000, billingDay: 10, category: '펫' });
    await render(<SubscriptionsScreen />);

    await fireEvent.press(await findItem('펫 보험'));
    expect(within(screen.getByTestId('category-field')).getByText('펫')).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '22000');
    await fireEvent.press(screen.getByText('수정 완료'));

    await waitFor(async () => expect((await listSubscriptions())[0].amount).toBe(22000));
    expect((await listSubscriptions())[0].category).toBe('펫');
  });

  it('등록 모달에는 삭제 버튼이 없다', async () => {
    await render(<SubscriptionsScreen />);
    await openAdd();

    expect(screen.queryByText('삭제')).toBeNull();
  });

  it('수정 모달의 삭제는 확인 Alert에서 삭제를 눌러야 실행되고 모달이 닫힌다', async () => {
    await addSubscription({ name: '통신비', amount: 55000, billingDay: 25 });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<SubscriptionsScreen />);

    await fireEvent.press(await findItem('통신비'));
    await fireEvent.press(screen.getByText('삭제'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.calls[0][0]).toBe('고정지출 삭제');
    expect(alert.mock.calls[0][1]).toBe('‘통신비’ 항목을 삭제할까요?\n삭제하면 되돌릴 수 없어요. 합계에서만 빼려면 수정 화면에서 ‘해지됨’으로 바꿔 주세요.');
    expect(await listSubscriptions()).toHaveLength(1);

    await alert.mock.calls[0][2]?.find((b) => b.text === '삭제')?.onPress?.();

    await waitFor(async () => expect(await listSubscriptions()).toHaveLength(0));
    expect(await screen.findByText('등록된 고정지출이 없습니다')).toBeTruthy();
    expect(screen.queryByText('고정지출 수정')).toBeNull();
  });

  it('항목을 길게 누르면 삭제 확인 Alert가 뜨고 확인하면 지워진다', async () => {
    await addSubscription({ name: '통신비', amount: 55000, billingDay: 25 });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<SubscriptionsScreen />);

    await fireEvent(await findItem('통신비'), 'longPress');
    expect(alert).toHaveBeenCalledTimes(1);
    // 목록에서 길게 눌러도 같은 문구(해지는 수정 화면에서 한다는 안내 포함)가 뜬다.
    expect(alert.mock.calls[0][1]).toContain('수정 화면에서 ‘해지됨’으로 바꿔 주세요.');
    await alert.mock.calls[0][2]?.find((b) => b.text === '삭제')?.onPress?.();

    await waitFor(async () => expect(await listSubscriptions()).toHaveLength(0));
  });

  // 해지·재개는 수정 모달의 상태 스위치로 한다.
  const toggleStatus = async (name: string) => {
    await fireEvent.press(await findItem(name));
    await fireEvent.press(screen.getByLabelText('사용 중'));
    await fireEvent.press(screen.getByText('수정 완료'));
  };

  it('목록에는 해지·재개 버튼 대신 상태 문구(사용 중/해지됨)만 보인다', async () => {
    await addSubscription({ name: '통신비', amount: 55000, billingDay: 25, category: '통신' });
    await render(<SubscriptionsScreen />);

    expect(await screen.findByText('사용 중')).toBeTruthy();
    expect(screen.queryByText('해지')).toBeNull();
    expect(screen.queryByText('재개')).toBeNull();
  });

  it('수정 모달의 상태 스위치로 해지하면 목록에 해지됨이 보이고 다시 켜면 사용 중으로 돌아온다', async () => {
    await addSubscription({ name: '통신비', amount: 55000, billingDay: 25 });
    await render(<SubscriptionsScreen />);

    await toggleStatus('통신비');
    await waitFor(async () => expect((await listSubscriptions())[0].isActive).toBe(false));
    expect(await screen.findByText('해지됨')).toBeTruthy();
    expect(screen.queryByText('사용 중')).toBeNull();
    // 이름 뒤의 "(해지됨)"은 더 이상 붙지 않는다.
    expect(screen.queryByText('통신비 (해지됨)')).toBeNull();

    await toggleStatus('통신비');
    await waitFor(async () => expect((await listSubscriptions())[0].isActive).toBe(true));
    expect(await screen.findByText('사용 중')).toBeTruthy();
  });

  it('수정 모달에는 상태 줄이 있고 사용 중 여부에 따라 문구가 바뀌며, 등록 모달에는 없다', async () => {
    await addSubscription({ name: '통신비', amount: 55000, billingDay: 25 });
    await render(<SubscriptionsScreen />);

    await fireEvent.press(await findItem('통신비'));
    const row = within(screen.getByTestId('status-row'));
    expect(row.getByText('사용 중')).toBeTruthy();
    expect(row.getByText('해지하면 합계에서 빠지고 기록은 남아요.')).toBeTruthy();
    expect(screen.getByLabelText('사용 중').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByLabelText('사용 중').props.accessibilityRole).toBe('switch');

    await fireEvent.press(screen.getByLabelText('사용 중'));
    expect(row.getByText('해지됨')).toBeTruthy();
    expect(screen.getByLabelText('사용 중').props.accessibilityState).toMatchObject({ checked: false });

    await fireEvent.press(screen.getByLabelText('닫기'));
    await fireEvent.press(await screen.findByLabelText('고정지출 추가'));
    expect(screen.queryByTestId('status-row')).toBeNull();
  });

  it('스위치를 바꿔도 저장하기 전에 닫으면 상태가 바뀌지 않는다', async () => {
    await addSubscription({ name: '통신비', amount: 55000, billingDay: 25 });
    await render(<SubscriptionsScreen />);

    await fireEvent.press(await findItem('통신비'));
    await fireEvent.press(screen.getByLabelText('사용 중'));
    await fireEvent.press(screen.getByLabelText('닫기'));

    expect((await listSubscriptions())[0].isActive).toBe(true);
    expect(await screen.findByText('사용 중')).toBeTruthy();
  });

  it('해지된 항목을 수정해서 다른 값만 바꿔도 해지 상태는 유지된다', async () => {
    await addSubscription({ name: '통신비', amount: 55000, billingDay: 25 });
    const [created] = await listSubscriptions();
    await setSubscriptionActive(created.id, false);
    await render(<SubscriptionsScreen />);

    await fireEvent.press(await findItem('통신비'));
    expect(screen.getByLabelText('사용 중').props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '60000');
    await fireEvent.press(screen.getByText('수정 완료'));

    await waitFor(async () => expect((await listSubscriptions())[0].amount).toBe(60000));
    expect((await listSubscriptions())[0].isActive).toBe(false);
  });

  it('같은 카테고리의 항목은 카테고리 제목 아래 한 묶음으로 보이고 묶음 안은 결제일 순이다', async () => {
    await addSubscription({ name: '유튜브 프리미엄', amount: 14900, billingDay: 20, category: '구독' });
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5, category: '구독' });
    await addSubscription({ name: '휴대폰', amount: 55000, billingDay: 25, category: '통신' });
    await render(<SubscriptionsScreen />);

    const subscriptionGroup = await screen.findByTestId('fixed-group-구독');
    const telecomGroup = screen.getByTestId('fixed-group-통신');
    const names = (group: typeof subscriptionGroup) => within(group).getAllByText(/^(넷플릭스|유튜브 프리미엄|휴대폰)$/).map((n) => ([] as unknown[]).concat(n.props.children).join(''));

    expect(names(subscriptionGroup)).toEqual(['넷플릭스', '유튜브 프리미엄']);
    expect(names(telecomGroup)).toEqual(['휴대폰']);
  });

  it('묶음 제목에 카테고리 아이콘과 그 묶음의 월 합계가 보이고, 묶음은 기본 카테고리 순서다', async () => {
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5, category: '구독' });
    await addSubscription({ name: '유튜브 프리미엄', amount: 14900, billingDay: 20, category: '구독' });
    await addSubscription({ name: '휴대폰', amount: 55000, billingDay: 25, category: '통신' });
    await addSubscription({ name: '실손보험', amount: 38000, billingDay: 15, category: '보험·금융' });
    await render(<SubscriptionsScreen />);
    const hidden = { includeHiddenElements: true };

    const group = await screen.findByTestId('fixed-group-구독');
    expect(within(group).getByText('31,900원')).toBeTruthy();
    expect(within(group).getByTestId('category-icon-expense_subscription', hidden)).toBeTruthy();
    expect(within(screen.getByTestId('fixed-group-보험·금융')).getByTestId('category-icon-expense_insurance', hidden)).toBeTruthy();
    // 기본 카테고리 순서: 통신 → 보험·금융 → 구독
    const order = screen.getAllByTestId(/^fixed-group-(?!header-)/).map((node) => node.props.testID);
    expect(order).toEqual(['fixed-group-통신', 'fixed-group-보험·금융', 'fixed-group-구독']);
  });

  it('묶음 사이와 항목 안쪽 여백이 넉넉하고 묶음 제목과 카드는 가깝다', async () => {
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
    await addSubscription({ name: '휴대폰', amount: 55000, billingDay: 25, category: '통신' });
    await render(<SubscriptionsScreen />);

    const groups = StyleSheet.flatten((await screen.findByTestId('fixed-groups')).props.style);
    const group = StyleSheet.flatten(screen.getByTestId('fixed-group-구독').props.style);
    const row = StyleSheet.flatten(within(screen.getByTestId('fixed-groups')).getByText('넷플릭스').parent!.parent!.props.style);

    // 묶음 사이 간격은 이전(16)보다 넓고, 제목과 카드 사이(묶음 안쪽)보다 넓다.
    expect(groups.gap).toBeGreaterThan(16);
    expect(groups.gap).toBeGreaterThan(group.gap);
    // 항목 줄의 위아래 여백은 이전(14)보다 넓다.
    expect(row.paddingVertical).toBeGreaterThan(14);
  });

  describe('다음 결제', () => {
    // 오늘 결제일인 항목으로 만들어 실행하는 날짜와 무관하게 결과가 같다.
    const todayDay = new Date().getDate();

    it('오른쪽에 다음 결제(오늘)와 항목 이름을 보여준다', async () => {
      await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: todayDay });
      await render(<SubscriptionsScreen />);

      const next = within(await screen.findByTestId('next-payment'));
      expect(next.getByText('다음 결제')).toBeTruthy();
      expect(next.getByText('오늘')).toBeTruthy();
      expect(next.getByText('넷플릭스')).toBeTruthy();
    });

    it('같은 날 결제가 여럿이면 금액이 가장 큰 항목 이름에 "외 N건"을 붙인다', async () => {
      await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: todayDay });
      await addSubscription({ name: '휴대폰 요금', amount: 55000, billingDay: todayDay, category: '통신' });
      await addSubscription({ name: '실손보험', amount: 38000, billingDay: todayDay, category: '보험·금융' });
      await render(<SubscriptionsScreen />);

      expect(within(await screen.findByTestId('next-payment')).getByText('휴대폰 요금 외 2건')).toBeTruthy();
    });

    // 오늘만 2026-11-28로 고정한다(Date만 가짜로 바꾼다).
    const withToday = async (run: () => Promise<void>) => {
      jest.useFakeTimers({
        now: new Date(2026, 10, 28),
        doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'performance', 'hrtime'],
      });
      try {
        await run();
      } finally {
        jest.useRealTimers();
      }
    };

    it('이번 달 안의 결제는 "N일 뒤"로 보여준다', async () => {
      await withToday(async () => {
        await addSubscription({ name: '인터넷 요금', amount: 22000, billingDay: 30, category: '통신' });
        await render(<SubscriptionsScreen />);

        expect(within(await screen.findByTestId('next-payment')).getByText('2일 뒤')).toBeTruthy();
      });
    });

    it('이번 달 결제가 모두 끝났으면 다음 달 결제를 "12월 5일"처럼 날짜로 보여준다', async () => {
      await withToday(async () => {
        await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
        await addSubscription({ name: '유튜브 프리미엄', amount: 14900, billingDay: 20 });
        await render(<SubscriptionsScreen />);

        const next = within(await screen.findByTestId('next-payment'));
        expect(next.getByText('12월 5일')).toBeTruthy();
        expect(next.queryByText(/일 뒤/)).toBeNull();
        expect(next.getByText('넷플릭스')).toBeTruthy();
      });
    });

    it('달이 바뀌는 내일 결제는 날짜가 아니라 "내일"로 보여준다', async () => {
      jest.useFakeTimers({
        now: new Date(2026, 10, 30),
        doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'performance', 'hrtime'],
      });
      try {
        await addSubscription({ name: '월세', amount: 500000, billingDay: 1, category: '주거·공과금' });
        await render(<SubscriptionsScreen />);

        expect(within(await screen.findByTestId('next-payment')).getByText('내일')).toBeTruthy();
      } finally {
        jest.useRealTimers();
      }
    });

    it('해지한 항목은 다음 결제에서 제외하고, 활성 항목이 없으면 블록을 숨긴다', async () => {
      await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: todayDay });
      const [created] = await listSubscriptions();
      await setSubscriptionActive(created.id, false);
      await render(<SubscriptionsScreen />);

      await screen.findByTestId('fixed-summary');
      expect(screen.queryByTestId('next-payment')).toBeNull();
    });

    it('오른쪽 블록은 너비가 고정되고 합계보다 작은 글자이며 왼쪽 합계는 한 줄을 유지한다', async () => {
      await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: todayDay });
      await render(<SubscriptionsScreen />);

      const block = StyleSheet.flatten((await screen.findByTestId('next-payment')).props.style);
      const when = StyleSheet.flatten(within(screen.getByTestId('next-payment')).getByText('오늘').props.style);
      const total = StyleSheet.flatten(within(screen.getByTestId('fixed-summary')).getByText('17,000원').props.style);

      expect(block.width).toBe(104);
      expect(when.fontSize).toBeLessThan(total.fontSize as number);
      expect(within(screen.getByTestId('fixed-summary')).getByText('17,000원').props.numberOfLines).toBe(1);
    });
  });

  it('위쪽에 이번 달 고정지출 합계와 활성 개수를 보여준다', async () => {
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
    await addSubscription({ name: '휴대폰', amount: 55000, billingDay: 25, category: '통신' });
    await render(<SubscriptionsScreen />);

    const summary = await screen.findByTestId('fixed-summary');
    expect(within(summary).getByText('이번 달 고정지출')).toBeTruthy();
    expect(within(summary).queryByText('월 고정지출')).toBeNull();
    expect(within(summary).getByText('72,000원')).toBeTruthy();
    expect(within(summary).getByText('활성 2개')).toBeTruthy();
  });

  it('해지한 항목은 묶음에 남지만 묶음 합계와 월 합계에서 빠진다', async () => {
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
    await addSubscription({ name: '유튜브 프리미엄', amount: 14900, billingDay: 20 });
    await render(<SubscriptionsScreen />);
    await screen.findByTestId('fixed-group-구독');

    await toggleStatus('넷플릭스');

    await waitFor(() => expect(within(screen.getByTestId('fixed-group-header-구독')).getByText('14,900원')).toBeTruthy());
    expect(within(screen.getByTestId('fixed-group-구독')).getByText('넷플릭스')).toBeTruthy();
    expect(within(screen.getByTestId('fixed-summary')).getByText('14,900원')).toBeTruthy();
    expect(within(screen.getByTestId('fixed-summary')).getByText('활성 1개')).toBeTruthy();
  });

  it('보험·금융 카테고리를 시트에서 고를 수 있다', async () => {
    await render(<SubscriptionsScreen />);
    await openAdd();

    await fireEvent.press(screen.getByTestId('category-field'));
    await fireEvent.press(screen.getByLabelText('보험·금융 카테고리 선택'));
    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스, 통신비)'), '실손보험');
    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '38000');
    await pickDay(15);
    await fireEvent.press(screen.getByText('등록'));

    await waitFor(async () => expect(await listSubscriptions()).toHaveLength(1));
    expect((await listSubscriptions())[0].category).toBe('보험·금융');
    expect(await screen.findByTestId('fixed-group-보험·금융')).toBeTruthy();
  });

  it('맨 아래에 수정·삭제·해지 안내가 있다', async () => {
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
    await render(<SubscriptionsScreen />);

    expect(await screen.findByText(/항목을 누르면 수정하거나 삭제할 수 있고, 길게 누르면 바로 삭제가 가능합니다/)).toBeTruthy();
    expect(screen.getByText(/해지는 수정 화면에서 할 수 있고/)).toBeTruthy();
  });
});
