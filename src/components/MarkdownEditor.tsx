import { useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { EditorView, keymap } from '@codemirror/view';
import { linter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { livePreview } from './editor/livePreview';
import { CjkEmphasis, Highlight, listIndentKeymap, timeSnippet } from './editor/markdownExtensions';
import { wikiLinkCompletionSource } from './editor/wikiLinkCompletion';

interface MarkdownEditorProps {
  value: string;
  readOnly?: boolean;
  onChange: (value: string) => void;
  onNavigateWikiLink?: (target: string) => void;
  onScrollLine?: (line: number) => void;
  onReady?: (scrollToLine: ((line: number) => void) | null) => void;
  // 맞춤법 검사 결과. 이후 편집은 CodeMirror가 위치를 따라 옮긴다.
  diagnostics?: Diagnostic[];
  getNotePaths?: () => string[];
}

export default function MarkdownEditor({ value, readOnly = false, onChange, onNavigateWikiLink, onScrollLine, onReady, diagnostics, getNotePaths }: MarkdownEditorProps) {
  const navigateRef = useRef(onNavigateWikiLink);
  const notePathsRef = useRef(getNotePaths);
  // 콜백은 커밋 이후 에디터 이벤트에서만 호출되므로, 커밋 시점에 최신 값을 담는다.
  useEffect(() => {
    navigateRef.current = onNavigateWikiLink;
    scrollLineRef.current = onScrollLine;
    readyRef.current = onReady;
    notePathsRef.current = getNotePaths;
  });
  const scrollLineRef = useRef(onScrollLine);
  const readyRef = useRef(onReady);
  const [view, setView] = useState<EditorView | null>(null);
  useEffect(() => {
    if (!view) return;
    const updateLine = () => scrollLineRef.current?.(view.state.doc.lineAt(view.lineBlockAtHeight(view.scrollDOM.scrollTop + 80).from).number);
    view.scrollDOM.addEventListener('scroll', updateLine, { passive: true });
    readyRef.current?.((line) => view.dispatch({ effects: EditorView.scrollIntoView(view.state.doc.line(line).from, { y: 'start', yMargin: 40 }) }));
    updateLine();
    return () => {
      view.scrollDOM.removeEventListener('scroll', updateLine);
      readyRef.current?.(null);
    };
  }, [view]);
  useEffect(() => {
    if (view && diagnostics) view.dispatch(setDiagnostics(view.state, diagnostics));
  }, [view, diagnostics]);
  const extensions = useMemo(
    () => [
      markdown({ base: markdownLanguage, extensions: [Highlight, CjkEmphasis] }),
      // [[ 입력 중이면 볼트의 노트 이름을 제안한다. 목록 조회는 이벤트 시점에 ref로 최신 값을 읽는다.
      // eslint-disable-next-line react-hooks/refs
      markdownLanguage.data.of({ autocomplete: wikiLinkCompletionSource(() => notePathsRef.current?.() ?? []) }),
      // 확장은 에디터당 한 번만 생성되므로 최신 콜백은 ref로 전달한다(이벤트 시점에 호출됨).
      // eslint-disable-next-line react-hooks/refs
      livePreview((target) => navigateRef.current?.(target)),
      keymap.of(listIndentKeymap),
      // 검사 결과 상태를 기본 구성에 둔다. setDiagnostics가 스스로 붙이는 확장은 재구성 때 사라진다.
      linter(null),
      timeSnippet,
      EditorView.lineWrapping,
      // 브라우저·운영체제의 맞춤법 검사기로 오타에 밑줄을 긋는다(CodeMirror 기본값은 꺼짐). 편집 모드에서만 동작한다.
      EditorView.contentAttributes.of({ spellcheck: 'true', autocorrect: 'off', autocapitalize: 'off' }),
      EditorView.theme({
        '&': { height: '100%', backgroundColor: 'transparent' },
        '.cm-scroller': {
          fontFamily: 'var(--font-markdown)',
          fontSize: 'var(--markdown-font-size)',
          lineHeight: 'var(--markdown-line-height)',
          color: 'var(--markdown-text)',
          padding: '34px clamp(24px, 6vw, 88px) 120px',
        },
        '.cm-content': { maxWidth: 'var(--editor-width)', margin: '0 auto', caretColor: 'var(--accent)' },
        '.cm-gutters': { display: 'none' },
        '.cm-activeLine': { backgroundColor: 'rgba(191, 95, 59, 0.035)' },
        '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
          backgroundColor: 'rgba(191, 95, 59, 0.16) !important',
        },
        '&.cm-focused': { outline: 'none' },
      }),
    ],
    [],
  );

  return (
    <CodeMirror
      value={value}
      extensions={extensions}
      onChange={onChange}
      onCreateEditor={setView}
      readOnly={readOnly}
      editable={!readOnly}
      autoFocus={!readOnly}
      basicSetup={{
        lineNumbers: false,
        foldGutter: false,
        highlightActiveLineGutter: false,
        bracketMatching: true,
        closeBrackets: true,
        autocompletion: true,
      }}
      height="100%"
      aria-label={readOnly ? '마크다운 읽기 모드' : '마크다운 라이브 프리뷰 편집기'}
    />
  );
}
