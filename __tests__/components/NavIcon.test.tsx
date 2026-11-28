import { render, screen } from '@testing-library/react-native';
import { NavIcon } from '@/components/NavIcon';
import { NAV_ICON_XML } from '@/constants/navIconXml';

describe('NavIcon', () => {
  it('아이콘을 그리고 크기를 따른다', async () => {
    await render(<NavIcon name="home" color="#5B4636" size={28} />);

    const icon = screen.getByTestId('nav-icon-home');
    expect(icon.props.style).toMatchObject({ width: 28, height: 28 });
  });

  it('선 색을 currentColor로 둬서 탭 색을 따르게 한다', () => {
    for (const xml of Object.values(NAV_ICON_XML)) {
      expect(xml).toContain('stroke="currentColor"');
      expect(xml).not.toContain('#5B4636');
    }
  });
});
