import { render, screen } from '@testing-library/react-native';
import AnalysisScreen from '@/src/app/(tabs)/analysis';

describe('분석 화면', () => {
  it('아직 비어 있으며 준비 중 안내를 보여준다', async () => {
    await render(<AnalysisScreen />);

    expect(screen.getByText('분석')).toBeTruthy();
    expect(screen.getByText('내역을 차트로 분석해 드릴 예정이에요.')).toBeTruthy();
  });
});
