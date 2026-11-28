import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

type IconProps = { color: ColorValue; size?: number };

function StrokeIcon({ d, color, size = 24 }: IconProps & { d: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
    </Svg>
  );
}

/** 닫기(✕) */
export const CloseIcon = (props: IconProps) => <StrokeIcon d="M6 6l12 12M18 6L6 18" {...props} />;
