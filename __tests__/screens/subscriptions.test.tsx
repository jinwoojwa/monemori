import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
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
  it('구독이 없으면 빈 상태 문구를 보여준다', async () => {
    await render(<SubscriptionsScreen />);
    expect(await screen.findByText('등록된 구독이 없습니다')).toBeTruthy();
  });

  it('입력해서 등록하면 목록에 나타나고 폼이 비워진다', async () => {
    await render(<SubscriptionsScreen />);

    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스)'), '넷플릭스');
    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '17,000');
    await fireEvent.changeText(screen.getByPlaceholderText('결제일 (1~31)'), '5');
    await fireEvent.press(screen.getByText('등록'));

    expect(await screen.findByText('넷플릭스')).toBeTruthy();
    expect(screen.getByText('매월 5일 · 구독')).toBeTruthy();
    expect(screen.getByText('17,000원')).toBeTruthy();
    expect(screen.getByPlaceholderText('이름 (예: 넷플릭스)').props.value).toBe('');
    expect(await listSubscriptions()).toHaveLength(1);
  });

  it('잘못된 값은 저장하지 않고 오류 Alert를 띄운다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<SubscriptionsScreen />);

    await fireEvent.changeText(screen.getByPlaceholderText('이름 (예: 넷플릭스)'), '넷플릭스');
    await fireEvent.changeText(screen.getByPlaceholderText('월 금액'), '17000');
    await fireEvent.changeText(screen.getByPlaceholderText('결제일 (1~31)'), '32');
    await fireEvent.press(screen.getByText('등록'));

    expect(alert).toHaveBeenCalledWith('입력을 확인해 주세요', expect.stringContaining('결제일'));
    expect(await listSubscriptions()).toHaveLength(0);
  });

  it('해지하면 해지됨 표시가 붙고 재개하면 돌아온다', async () => {
    await addSubscription({ name: '통신비', amount: 55000, billingDay: 25 });
    await render(<SubscriptionsScreen />);

    await fireEvent.press(await screen.findByText('해지'));
    expect(await screen.findByText('통신비 (해지됨)')).toBeTruthy();

    await fireEvent.press(screen.getByText('재개'));
    expect(await screen.findByText('통신비')).toBeTruthy();
    expect((await listSubscriptions())[0].isActive).toBe(true);
  });
});
