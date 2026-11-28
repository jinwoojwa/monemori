import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, type TextStyle } from 'react-native';
import { FONTS, Text, TextInput, fontFamilyFor } from '@/components/Text';

describe('fontFamilyFor', () => {
  const family = (...weights: TextStyle['fontWeight'][]) => weights.map((weight) => fontFamilyFor(weight));

  it('굵기를 Pretendard 파일 이름으로 바꾼다', () => {
    expect(family(undefined, 'normal', '300', '400')).toEqual(Array(4).fill(FONTS.regular));
    expect(family('500', '600')).toEqual([FONTS.semibold, FONTS.semibold]);
    expect(family('700', 'bold', '800', '900')).toEqual(Array(4).fill(FONTS.bold));
  });
});

describe('Text / TextInput', () => {
  const flatStyle = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never);

  it('굵기에 맞는 폰트를 붙이고 다른 스타일은 유지한다', async () => {
    await render(
      <>
        <Text style={{ fontSize: 20, color: 'red' }}>기본</Text>
        <Text style={{ fontSize: 20, fontWeight: '600' }}>중간</Text>
        <Text style={{ fontWeight: '700' }}>굵게</Text>
      </>,
    );

    expect(flatStyle(screen.getByText('기본'))).toMatchObject({ fontFamily: FONTS.regular, fontSize: 20, color: 'red' });
    expect(flatStyle(screen.getByText('중간'))).toMatchObject({ fontFamily: FONTS.semibold, fontSize: 20 });
    expect(flatStyle(screen.getByText('굵게')).fontFamily).toBe(FONTS.bold);
  });

  it('굵기 파일을 이미 골랐으므로 fontWeight는 normal로 덮어 이중으로 굵어지지 않게 한다', async () => {
    await render(<Text style={{ fontWeight: '600' }}>제목</Text>);

    expect(flatStyle(screen.getByText('제목')).fontWeight).toBe('normal');
  });

  it('fontFamily를 직접 지정하면 그대로 둔다', async () => {
    await render(<Text style={{ fontFamily: 'Menlo' }}>코드</Text>);

    expect(flatStyle(screen.getByText('코드')).fontFamily).toBe('Menlo');
  });

  it('스타일이 없어도 Regular를 쓴다', async () => {
    await render(<Text>그냥</Text>);

    expect(flatStyle(screen.getByText('그냥')).fontFamily).toBe(FONTS.regular);
  });

  it('TextInput에도 같은 폰트 규칙을 적용하고 다른 속성은 그대로 넘긴다', async () => {
    await render(<TextInput placeholder="입력" style={{ fontWeight: '600', height: 48 }} keyboardType="numeric" autoFocus />);

    const input = screen.getByPlaceholderText('입력');
    expect(flatStyle(input)).toMatchObject({ fontFamily: FONTS.semibold, height: 48 });
    expect(input.props.keyboardType).toBe('numeric');
    expect(input.props.autoFocus).toBe(true);
  });
});

describe('앱 폰트 파일과 적용 범위', () => {
  const root = join(__dirname, '..', '..');

  it('Pretendard 세 굵기 파일과 OFL 라이선스 문서가 저장소에 포함돼 있다', () => {
    for (const family of Object.values(FONTS)) {
      expect(existsSync(join(root, 'assets', 'fonts', `${family}.otf`))).toBe(true);
    }
    const license = readFileSync(join(root, 'assets', 'fonts', 'LICENSE-Pretendard.txt'), 'utf8');
    expect(license).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect(license).toContain('Pretendard');
  });

  it('화면과 컴포넌트는 react-native의 Text·TextInput·Button 대신 앱 폰트가 적용된 것을 쓴다', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          if (name !== '__tests__') walk(path);
        } else if (path.endsWith('.tsx') && !path.endsWith(join('components', 'Text.tsx'))) {
          files.push(path);
        }
      }
    };
    walk(join(root, 'src'));
    walk(join(root, 'components'));

    const offenders = files.filter((file) => {
      const match = /import \{([^}]*)\} from 'react-native';/.exec(readFileSync(file, 'utf8'));
      return match?.[1].split(',').some((name) => ['Text', 'TextInput', 'Button'].includes(name.trim()));
    });
    expect(offenders).toEqual([]);
  });
});
