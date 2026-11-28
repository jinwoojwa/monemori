import { View, type ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SATISFACTION_LABELS } from '@/lib/satisfaction';
import { colors } from '@/constants/theme';
import type { Satisfaction } from '@/types/domain';

type IconProps = { color: ColorValue; size?: number };

function StrokeIcon({ d, color, size = 24 }: IconProps & { d: string | string[] }) {
  const paths = Array.isArray(d) ? d : [d];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {paths.map((path) => (
        <Path key={path} d={path} />
      ))}
    </Svg>
  );
}

/** 닫기(✕) */
export const CloseIcon = (props: IconProps) => <StrokeIcon d="M6 6l12 12M18 6L6 18" {...props} />;

// 지출 만족도 표정: 둥근 얼굴 + 눈 두 점 + 입. 선 두께와 둥근 끝을 다른 아이콘과 맞췄다.
const FACE = 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Z';
const EYES = 'M9 10h.01M15 10h.01';
const MOUTHS: Record<Satisfaction, string> = {
  1: 'M8.5 16.5c1-1.5 2.2-2.2 3.5-2.2s2.5.7 3.5 2.2', // 아쉬워요: 처진 입꼬리
  2: 'M9 15.5h6', // 보통이에요: 일자 입
  3: 'M8.5 14c1 1.5 2.2 2.2 3.5 2.2s2.5-.7 3.5-2.2', // 만족해요: 올라간 입꼬리
  4: 'M8.5 15.5c1-1 2-1 3.5 0s2.5 1 3.5 0', // 어쩔 수 없어요: 물결 입
};

/** 지출 만족도 표정 아이콘(1 아쉬워요, 2 보통이에요, 3 만족해요, 4 어쩔 수 없어요). */
export const SatisfactionIcon = ({ value, ...props }: IconProps & { value: Satisfaction }) => (
  <StrokeIcon d={[FACE, EYES, MOUTHS[value]]} {...props} />
);

/** 목록 항목에 붙이는 작은 만족도 표시. 아쉬움은 테라코타, 보통은 연한 회색, 만족은 세이지로 은은하게 칠한다. */
export function SatisfactionMark({ value, size = 18 }: { value: Satisfaction; size?: number }) {
  const color = value === 1 ? colors.expense : value === 3 ? colors.income : colors.textSubtle; // 보통·어쩔 수 없어요는 연한 회색
  return (
    <View testID={`satisfaction-${value}`} accessibilityLabel={`만족도 ${SATISFACTION_LABELS[value]}`}>
      <SatisfactionIcon value={value} color={color} size={size} />
    </View>
  );
}
