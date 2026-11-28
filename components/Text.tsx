import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps, type TextStyle } from 'react-native';

/**
 * 앱 폰트(Pretendard). 굵기마다 파일이 따로라서 굵기 대신 폰트 이름(fontFamily)으로 고른다.
 * 파일은 assets/fonts에 있고 루트 레이아웃에서 불러온다. 라이선스는 SIL OFL 1.1(assets/fonts/LICENSE-Pretendard.txt).
 */
export const FONTS = {
  regular: 'Pretendard-Regular',
  semibold: 'Pretendard-SemiBold',
  bold: 'Pretendard-Bold',
} as const;

/** 화면에 쓰는 굵기(400·600·700)를 폰트 이름으로 바꾼다. 300 이하는 Regular, 500·600은 SemiBold, 700 이상은 Bold. */
export function fontFamilyFor(weight: TextStyle['fontWeight']): string {
  const numeric = weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
  if (numeric >= 700) return FONTS.bold;
  if (numeric >= 500) return FONTS.semibold;
  return FONTS.regular;
}

/**
 * 스타일의 fontWeight에 맞는 Pretendard를 붙인다. fontFamily를 직접 지정했으면 그대로 둔다.
 * 굵기 파일을 이미 골랐으므로 fontWeight는 normal로 덮어, 안드로이드 등에서 한 번 더 굵게 합성되지 않게 한다.
 */
export function withFont(style: TextProps['style']): TextProps['style'] {
  const flat = StyleSheet.flatten(style) ?? {};
  return [style, { fontFamily: flat.fontFamily ?? fontFamilyFor(flat.fontWeight), fontWeight: 'normal' }];
}

/** react-native의 Text에 Pretendard를 적용한 것. 앱에서는 react-native의 Text 대신 이것을 쓴다. */
export function Text({ style, ...props }: TextProps) {
  return <RNText {...props} style={withFont(style)} />;
}

/** react-native의 TextInput에 Pretendard를 적용한 것. */
export function TextInput({ style, ...props }: TextInputProps) {
  return <RNTextInput {...props} style={withFont(style)} />;
}
