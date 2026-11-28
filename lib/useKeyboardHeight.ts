import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, LayoutAnimation, Platform } from 'react-native';

/** 키보드가 내려갈 때 하단 영역이 따라 내려가는 시간의 상한(ms). 길면 느리게 끌려 내려오는 느낌이 난다. */
export const KEYBOARD_HIDE_MAX_DURATION = 180;
const SHOW_FALLBACK_DURATION = 250;

/**
 * iOS 키보드 높이(올라와 있지 않으면 0). 하단 고정 버튼을 키보드 위로 올리는 데 쓴다.
 * 페이지 시트 모달은 아래쪽 끝이 화면 아래와 같아서 이 높이만큼 띄우면 키보드와 겹치지 않는다.
 * Android는 키보드가 창 크기를 줄여 주므로 항상 0이다.
 *
 * - 올라올 때: 키보드와 같은 곡선·시간으로 따라 올라온다.
 * - 내려갈 때: 키보드가 내려가며 보내는 keyboardWillChangeFrame은 무시하고(높이가 그대로라 다시 올리게 됨),
 *   keyboardWillHide 한 번만 짧은 시간(상한 KEYBOARD_HIDE_MAX_DURATION)으로 내린다.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = (next: number, duration?: number) => {
      LayoutAnimation.configureNext({
        duration: duration && duration > 0 ? duration : SHOW_FALLBACK_DURATION,
        update: { type: LayoutAnimation.Types.keyboard },
      });
      setHeight(next);
    };
    const hide = (duration?: number) => {
      LayoutAnimation.configureNext({
        duration: Math.min(duration && duration > 0 ? duration : KEYBOARD_HIDE_MAX_DURATION, KEYBOARD_HIDE_MAX_DURATION),
        update: { type: LayoutAnimation.Types.easeOut },
      });
      setHeight(0);
    };
    const subscriptions = [
      Keyboard.addListener('keyboardWillShow', (e) => show(e.endCoordinates.height, e.duration)),
      // 키보드 종류가 바뀌어 높이가 달라질 때. 화면 밖으로 내려가는 중(숨김)의 프레임 변화는 무시한다.
      Keyboard.addListener('keyboardWillChangeFrame', (e) => {
        if (e.endCoordinates.screenY >= Dimensions.get('window').height) return;
        show(e.endCoordinates.height, e.duration);
      }),
      Keyboard.addListener('keyboardWillHide', (e) => hide(e.duration)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);

  return height;
}
