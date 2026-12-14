import type { LanguageDescription } from '@codemirror/language';
import { languages } from '@codemirror/language-data';

// 코드 블록 언어 이름(및 js, py 같은 별칭)을 CodeMirror 언어 정의로 찾는다.
export function findCodeLanguage(name?: string): LanguageDescription | undefined {
  const lowered = name?.trim().toLowerCase();
  if (!lowered) return undefined;
  return languages.find(
    (language) => language.name.toLowerCase() === lowered || language.alias.includes(lowered),
  );
}
