import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete';

export interface WikiLinkContext {
  from: number;
  typed: string;
}

// 커서 앞 텍스트가 닫히지 않은 [[링크 내부라면 입력을 시작한 위치와 현재 입력을 돌려준다.
// 링크가 이미 닫혔거나(]]) 별칭 구간(| 뒤)이면 완성을 제안하지 않는다.
export function wikiLinkContext(textBefore: string): WikiLinkContext | null {
  const open = textBefore.lastIndexOf('[[');
  if (open === -1) return null;
  const rest = textBefore.slice(open + 2);
  if (/[\][|]/.test(rest)) return null;
  return { from: open + 2, typed: rest };
}

export function noteDisplayName(path: string) {
  return path.split('/').at(-1)?.replace(/\.md$/i, '') ?? path;
}

// 커서 직후가 ]]인지에 따라 완성 시 링크를 닫을지 결정한다.
export function completionInsert(name: string, after: string) {
  return after === ']]' ? name : `${name}]]`;
}

function buildOptions(paths: string[], after: string): Completion[] {
  const seen = new Set<string>();
  const options: Completion[] = [];
  for (const path of paths) {
    const name = noteDisplayName(path);
    if (seen.has(name)) continue;
    seen.add(name);
    const folder = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : undefined;
    options.push({
      label: name,
      detail: folder,
      boost: folder ? -1 : 1,
      apply: (view, _completion, from, to) => {
        view.dispatch({
          changes: { from, to, insert: completionInsert(name, after) },
          selection: { anchor: from + completionInsert(name, after).length },
        });
      },
    });
  }
  return options;
}

// [[ 입력 중일 때 볼트의 노트 이름을 제안하는 완성 소스. 노트 목록은 호출 시점에 조회해
// 항상 최신 상태를 반영한다(에디터 확장은 한 번만 생성되기 때문).
export function wikiLinkCompletionSource(getPaths: () => string[]) {
  return (context: CompletionContext): CompletionResult | null => {
    const line = context.state.doc.lineAt(context.pos);
    const match = wikiLinkContext(line.text.slice(0, context.pos - line.from));
    if (!match) return null;
    const after = context.state.doc.sliceString(context.pos, context.pos + 2);
    return {
      from: line.from + match.from,
      options: buildOptions(getPaths(), after),
      validFor: /^[^[\]|]*$/,
    };
  };
}
