import { render, screen } from '@testing-library/react-native';
import { SatisfactionIcon, SatisfactionMark } from '@/components/Icons';
import { SATISFACTION_LABELS, SATISFACTIONS, isSatisfaction, satisfactionFromLabel } from '@/lib/satisfaction';

describe('만족도 아이콘', () => {
  it('4가지 표정 아이콘이 각각 그려진다', async () => {
    for (const value of SATISFACTIONS) {
      const { unmount } = await render(<SatisfactionIcon value={value} color="#000" />);
      await unmount();
    }
  });

  it('목록용 표시는 만족도 이름을 접근성 라벨로 갖는다', async () => {
    await render(<SatisfactionMark value={1} />);

    expect(screen.getByLabelText('만족도 아쉬워요')).toBeTruthy();
    expect(screen.getByTestId('satisfaction-1')).toBeTruthy();
  });

  it('어쩔 수 없어요도 목록용 표시로 그려진다', async () => {
    await render(<SatisfactionMark value={4} />);

    expect(screen.getByLabelText('만족도 어쩔 수 없어요')).toBeTruthy();
  });
});

describe('만족도 도우미', () => {
  it('값 검사와 이름 변환', () => {
    expect(SATISFACTIONS.map(isSatisfaction)).toEqual([true, true, true, true]);
    expect([0, 5, '1', null, undefined].map(isSatisfaction)).toEqual([false, false, false, false, false]);
    expect(SATISFACTIONS.map((v) => satisfactionFromLabel(SATISFACTION_LABELS[v]))).toEqual([1, 2, 3, 4]);
    expect(satisfactionFromLabel('어쩔 수 없어요')).toBe(4);
    expect(satisfactionFromLabel(' 만족해요 ')).toBe(3);
    expect(satisfactionFromLabel('최고예요')).toBeUndefined();
  });
});
