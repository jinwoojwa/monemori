import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Alert, StyleSheet } from 'react-native';
import SubscriptionsScreen from '@/src/app/(tabs)/subscriptions';
import { initializeDatabase } from '@/lib/database';
import { addSubscription, listSubscriptions } from '@/lib/repositories';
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

describe('구독 화면', () => {
  const openAdd = async () => fireEvent.press(await screen.findByLabelText('구독 추가'));
  const form = () => within(screen.getByTestId('subscription-form'));
  const pickDay = async (day: number) => {
    await fireEvent.press(screen.getByTestId('billing-day-field'));
    await fireEvent.press(screen.getByLabelText(`매월 ${day}일`));
  };

  it('구독이 없으면 빈 상태 문구와 + 버튼 안내를 보여준다', async () => {
    await render(<SubscriptionsScreen />);

    expect(await screen.findByText('등록된 구독이 없습니다')).toBeTruthy();
    expect(screen.getByText(/오른쪽 아래 \+ 버튼/)).toBeTruthy();
    expect(screen.queryByText(/길게 누르면/)).toBeNull();
  });

  it('+ 버튼으로 모달을 열어 등록하면 모달이 닫히고 목록에 나타난다', async () => {
    await render(<SubscriptionsScreen />);
    expect(screen.queryByPlaceholderText('이름 (예: 넷플릭스)')).toBeNull();

    await openAdd();
    expect(screen.getByText('구독 등록')).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스)'), '넷플릭스');
    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '17000');
    await pickDay(5);
    await fireEvent.press(screen.getByText('등록'));

    expect(await screen.findByText('넷플릭스')).toBeTruthy();
    expect(screen.getByText('매월 5일 · 구독')).toBeTruthy();
    expect(screen.getByText('17,000원')).toBeTruthy();
    expect(screen.queryByPlaceholderText('이름 (예: 넷플릭스)')).toBeNull();
    expect(await listSubscriptions()).toHaveLength(1);
  });

  it('금액에 쉼표와 원 단위가 붙고 이름 칸은 자동 포커스, 입력창 높이는 고정이다', async () => {
    await render(<SubscriptionsScreen />);
    await openAdd();

    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '17000');

    expect(screen.getByPlaceholderText('월 금액').props.value).toBe('17,000');
    expect(form().getByText('원', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByPlaceholderText('이름 (예: 넷플릭스)').props.autoFocus).toBe(true);
    expect(StyleSheet.flatten(screen.getByPlaceholderText('이름 (예: 넷플릭스)').props.style).height).toBe(48);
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
    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스)'), '휴대폰');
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

    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스)'), '넷플릭스');
    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '17000');
    await fireEvent.press(screen.getByText('등록'));

    expect(alert).toHaveBeenCalledWith('입력을 확인해 주세요', expect.stringContaining('결제일'));
    expect(await listSubscriptions()).toHaveLength(0);
    expect(screen.getByPlaceholderText('월 금액')).toBeTruthy();
  });

  it('모달을 닫으면 저장하지 않고, 다시 열면 빈 폼이다', async () => {
    await render(<SubscriptionsScreen />);

    await openAdd();
    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스)'), '임시');
    await fireEvent.press(screen.getByLabelText('닫기'));
    expect(await listSubscriptions()).toHaveLength(0);

    await openAdd();
    expect(screen.getByPlaceholderText('이름 (예: 넷플릭스)').props.value).toBe('');
  });

  it('항목을 누르면 값이 채워진 수정 모달이 열리고 수정하면 반영된다', async () => {
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
    await render(<SubscriptionsScreen />);

    await fireEvent.press(await screen.findByText('넷플릭스'));
    expect(screen.getByText('구독 수정')).toBeTruthy();
    expect(screen.getByPlaceholderText('이름 (예: 넷플릭스)').props.value).toBe('넷플릭스');
    expect(screen.getByPlaceholderText('월 금액').props.value).toBe('17,000');
    expect(within(screen.getByTestId('billing-day-field')).getByText('매월 5일')).toBeTruthy();
    expect(screen.getByText('삭제')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '19000');
    await fireEvent.press(screen.getByText('수정 완료'));

    expect(await screen.findByText('19,000원')).toBeTruthy();
    expect(screen.queryByText('구독 수정')).toBeNull();
    expect((await listSubscriptions())[0].amount).toBe(19000);
  });

  it('직접 입력돼 있던 카테고리의 구독을 수정해도 그 카테고리가 유지된다', async () => {
    await addSubscription({ name: '펫 보험', amount: 20000, billingDay: 10, category: '펫' });
    await render(<SubscriptionsScreen />);

    await fireEvent.press(await screen.findByText('펫 보험'));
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

    await fireEvent.press(await screen.findByText('통신비'));
    await fireEvent.press(screen.getByText('삭제'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(await listSubscriptions()).toHaveLength(1);

    await alert.mock.calls[0][2]?.find((b) => b.text === '삭제')?.onPress?.();

    await waitFor(async () => expect(await listSubscriptions()).toHaveLength(0));
    expect(await screen.findByText('등록된 구독이 없습니다')).toBeTruthy();
    expect(screen.queryByText('구독 수정')).toBeNull();
  });

  it('항목을 길게 누르면 삭제 확인 Alert가 뜨고 확인하면 지워진다', async () => {
    await addSubscription({ name: '통신비', amount: 55000, billingDay: 25 });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<SubscriptionsScreen />);

    await fireEvent(await screen.findByText('통신비'), 'longPress');
    expect(alert).toHaveBeenCalledTimes(1);
    await alert.mock.calls[0][2]?.find((b) => b.text === '삭제')?.onPress?.();

    await waitFor(async () => expect(await listSubscriptions()).toHaveLength(0));
  });

  it('해지하면 해지됨 표시가 붙고 재개하면 돌아온다', async () => {
    await addSubscription({ name: '통신비', amount: 55000, billingDay: 25 });
    await render(<SubscriptionsScreen />);

    await fireEvent.press(await screen.findByText('해지'));
    expect(await screen.findByText('통신비 (해지됨)')).toBeTruthy();
    expect((await listSubscriptions())[0].isActive).toBe(false);

    await fireEvent.press(screen.getByText('재개'));
    expect(await screen.findByText('통신비')).toBeTruthy();
    expect((await listSubscriptions())[0].isActive).toBe(true);
  });

  it('목록 항목에 카테고리 아이콘이 붙고 맨 아래에 수정·삭제 안내가 있다', async () => {
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
    await render(<SubscriptionsScreen />);

    expect(await screen.findByTestId('category-icon-expense_subscription', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText(/항목을 누르면 수정하거나 삭제할 수 있고, 길게 누르면 바로 삭제가 가능합니다/)).toBeTruthy();
  });
});
