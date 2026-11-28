// assets 아래 SVG 아이콘을 앱에서 바로 쓰는 TS 상수로 묶는다.
//  - assets/category-icons/*.svg → constants/categoryIconXml.ts (색은 파일에 박힌 그대로)
//  - assets/nav-icons/*.svg      → constants/navIconXml.ts      (선 색 #5B4636을 currentColor로 바꿔 탭 활성·비활성 색을 입힐 수 있게 함)
// SVG를 바꾸거나 추가한 뒤 `npm run build:icons`로 다시 생성한다. (생성 파일은 직접 수정하지 않는다)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function build({ dir, out, constName, typeName, transform = (xml) => xml }) {
  const base = join(root, 'assets', dir);
  const files = readdirSync(base).filter((name) => name.endsWith('.svg')).sort();
  const entries = files.map((name) => {
    const xml = transform(readFileSync(join(base, name), 'utf8').trim().replace(/\r?\n\s*/g, ''));
    return `  ${name.replace(/\.svg$/, '')}: ${JSON.stringify(xml)},`;
  });
  const output = `// 자동 생성 파일: scripts/build-icons.mjs (원본: assets/${dir}/*.svg)
// 직접 수정하지 말고 SVG를 고친 뒤 \`npm run build:icons\`를 실행한다.
export const ${constName} = {
${entries.join('\n')}
} as const;

export type ${typeName} = keyof typeof ${constName};
`;
  writeFileSync(join(root, 'constants', out), output);
  console.log(`${files.length}개 아이콘을 constants/${out}로 생성했습니다.`);
}

build({ dir: 'category-icons', out: 'categoryIconXml.ts', constName: 'CATEGORY_ICON_XML', typeName: 'CategoryIconKey' });
build({
  dir: 'nav-icons',
  out: 'navIconXml.ts',
  constName: 'NAV_ICON_XML',
  typeName: 'NavIconKey',
  transform: (xml) => xml.replaceAll('stroke="#5B4636"', 'stroke="currentColor"'),
});
