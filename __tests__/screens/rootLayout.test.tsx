import { fireEvent, render, screen } from '@testing-library/react-native';
import RootLayout from '@/src/app/_layout';
import { initializeDatabase } from '@/lib/database';

jest.mock('expo-router', () => ({
  Stack: () => require('react-native').Text && require('react').createElement(require('react-native').Text, null, '앱 본문'),
}));
jest.mock('@/lib/database', () => ({ initializeDatabase: jest.fn() }));
// 폰트 로딩 결과를 테스트에서 조절한다. 기본은 불러오기 성공.
const mockUseFonts = jest.fn();
jest.mock('expo-font', () => ({ useFonts: (...args: unknown[]) => mockUseFonts(...args) }));

const mockInitialize = initializeDatabase as jest.MockedFunction<typeof initializeDatabase>;

describe('루트 레이아웃', () => {
  beforeEach(() => {
    mockUseFonts.mockReturnValue([true, null]);
  });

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

  it('폰트를 불러오는 동안에는 본문 대신 로딩 화면을 보이고, 불러오면 본문을 보여준다', async () => {
    mockInitialize.mockResolvedValue(undefined);
    mockUseFonts.mockReturnValue([false, null]);
    const { rerender } = await render(<RootLayout />);
    expect(screen.queryByText('앱 본문')).toBeNull();

    mockUseFonts.mockReturnValue([true, null]);
    await rerender(<RootLayout />);
    expect(await screen.findByText('앱 본문')).toBeTruthy();
  });

  it('폰트 로딩이 실패해도 시스템 폰트로 앱을 계속 쓸 수 있다', async () => {
    mockInitialize.mockResolvedValue(undefined);
    mockUseFonts.mockReturnValue([false, new Error('폰트 오류')]);
    await render(<RootLayout />);

    expect(await screen.findByText('앱 본문')).toBeTruthy();
  });

  it('Pretendard 세 굵기를 등록한다', async () => {
    mockInitialize.mockResolvedValue(undefined);
    await render(<RootLayout />);

    const registered = Object.keys(mockUseFonts.mock.calls[0][0] as Record<string, unknown>);
    expect(registered.sort()).toEqual(['Pretendard-Bold', 'Pretendard-Regular', 'Pretendard-SemiBold']);
  });
});
