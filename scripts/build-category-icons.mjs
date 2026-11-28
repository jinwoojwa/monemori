// assets/category-icons/*.svg 를 constants/categoryIconXml.ts 로 묶는다.
// SVG를 바꾸거나 추가한 뒤 `npm run build:icons`로 다시 생성한다. (직접 수정하지 않는다)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'assets', 'category-icons');
const files = readdirSync(dir).filter((name) => name.endsWith('.svg')).sort();

const entries = files.map((name) => {
  const xml = readFileSync(join(dir, name), 'utf8').trim().replace(/\r?\n\s*/g, '');
  return `  ${name.replace(/\.svg$/, '')}: ${JSON.stringify(xml)},`;
});

const output = `// 자동 생성 파일: scripts/build-category-icons.mjs (원본: assets/category-icons/*.svg)
// 직접 수정하지 말고 SVG를 고친 뒤 \`npm run build:icons\`를 실행한다.
export const CATEGORY_ICON_XML = {
${entries.join('\n')}
} as const;

export type CategoryIconKey = keyof typeof CATEGORY_ICON_XML;
`;

writeFileSync(join(root, 'constants', 'categoryIconXml.ts'), output);
console.log(`${files.length}개 아이콘을 constants/categoryIconXml.ts로 생성했습니다.`);
