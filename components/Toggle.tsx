import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet } from 'react-native';
import { colors } from '@/constants/theme';

/** 토글 손잡이가 움직이는 시간(ms). iOS 기본 Switch의 출렁이는 애니메이션이 과해서 짧고 차분하게 직접 만들었다. */
export const TOGGLE_DURATION = 120;
export const TOGGLE_WIDTH = 58;

// 가로를 기본 스위치(50)보다 조금 넓게 둔다. 높이는 그대로라 알약이 더 길쭉하다.
const TRACK_WIDTH = TOGGLE_WIDTH;
const TRACK_HEIGHT = 30;
const THUMB = 26;
const TRAVEL = TRACK_WIDTH - THUMB - 4;

/**
 * 켜고 끄는 토글. 손잡이만 짧게(120ms) 미끄러지듯 움직이고 트랙 색은 바로 바뀐다.
 * 켜짐은 모카, 꺼짐은 연한 회색이다. 접근성에서는 스위치(켜짐 여부)로 읽힌다.
 */
export function Toggle({ value, onValueChange, accessibilityLabel }: { value: boolean; onValueChange: (value: boolean) => void; accessibilityLabel: string }) {
  // 손잡이 위치. 처음 값에서 시작하고(첫 렌더에 애니메이션 없음), 값이 바뀔 때만 움직인다.
  const [position] = useState(() => new Animated.Value(value ? TRAVEL : 0));

  useEffect(() => {
    Animated.timing(position, {
      toValue: value ? TRAVEL : 0,
      duration: TOGGLE_DURATION,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [value, position]);

  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      hitSlop={8}
      style={[styles.track, value ? styles.trackOn : styles.trackOff]}
    >
      <Animated.View style={[styles.thumb, { transform: [{ translateX: position }] }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: TRACK_WIDTH, height: TRACK_HEIGHT, borderRadius: TRACK_HEIGHT / 2, padding: 2, justifyContent: 'center' },
  trackOn: { backgroundColor: colors.primary },
  trackOff: { backgroundColor: colors.borderStrong },
  thumb: { width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: colors.surface },
});
