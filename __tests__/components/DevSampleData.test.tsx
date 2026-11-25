import { render, screen } from '@testing-library/react-native';
import { DevSampleData } from '@/components/DevSampleData';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => require('@/lib/testing/fakeSqlite').createFakeDatabase(),
}));

const globals = globalThis as unknown as { __DEV__: boolean };

describe('DevSampleData', () => {
  const original = globals.__DEV__;
  afterEach(() => {
    globals.__DEV__ = original;
  });

  it('개발 모드에서는 넣기·지우기 버튼을 보여준다', async () => {
    globals.__DEV__ = true;
    await render(<DevSampleData onChanged={() => undefined} />);

    expect(screen.getByText('샘플 데이터 넣기')).toBeTruthy();
    expect(screen.getByText('샘플 데이터 지우기')).toBeTruthy();
  });

  it('릴리스 빌드(__DEV__ false)에서는 아무것도 그리지 않는다', async () => {
    globals.__DEV__ = false;
    await render(<DevSampleData onChanged={() => undefined} />);

    expect(screen.queryByText('샘플 데이터 넣기')).toBeNull();
    expect(screen.queryByText('개발용 샘플 데이터')).toBeNull();
  });
});
