import { fireEvent, render, screen } from '@testing-library/react-native';
import RootLayout from '@/src/app/_layout';
import { initializeDatabase } from '@/lib/database';

jest.mock('expo-router', () => ({
  Stack: () => require('react-native').Text && require('react').createElement(require('react-native').Text, null, '앱 본문'),
}));
jest.mock('@/lib/database', () => ({ initializeDatabase: jest.fn() }));

const mockInitialize = initializeDatabase as jest.MockedFunction<typeof initializeDatabase>;

describe('루트 레이아웃', () => {
  it('초기화가 성공하면 앱 본문을 보여준다', async () => {
    mockInitialize.mockResolvedValueOnce(undefined);
    await render(<RootLayout />);
    expect(await screen.findByText('앱 본문')).toBeTruthy();
  });

  it('초기화가 실패하면 오류 화면과 메시지를 보여주고, 다시 시도로 복구한다', async () => {
    mockInitialize.mockRejectedValueOnce(new Error('디스크가 가득 찼습니다'));
    await render(<RootLayout />);

    expect(await screen.findByText('데이터를 불러오지 못했습니다')).toBeTruthy();
    expect(screen.getByText('디스크가 가득 찼습니다')).toBeTruthy();
    expect(screen.queryByText('앱 본문')).toBeNull();

    mockInitialize.mockResolvedValueOnce(undefined);
    await fireEvent.press(screen.getByText('다시 시도'));
    expect(await screen.findByText('앱 본문')).toBeTruthy();
    expect(screen.queryByText('데이터를 불러오지 못했습니다')).toBeNull();
  });

  it('Error가 아닌 값으로 실패해도 알 수 없는 오류로 표시한다', async () => {
    mockInitialize.mockRejectedValueOnce('문자열 오류');
    await render(<RootLayout />);
    expect(await screen.findByText('알 수 없는 오류')).toBeTruthy();
  });
});
