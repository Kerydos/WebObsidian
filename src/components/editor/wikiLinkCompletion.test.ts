import { describe, expect, it } from 'vitest';
import {
  completionInsert,
  noteDisplayName,
  wikiLinkContext,
} from './wikiLinkCompletion';

describe('wikiLinkContext', () => {
  it('detects an open link and reports where the typed name starts', () => {
    expect(wikiLinkContext('텍스트 [[새')).toEqual({ from: 6, typed: '새' });
  });

  it('returns null when the link is already closed', () => {
    expect(wikiLinkContext('[[닫힘]] 그리고 [[열')).toEqual({ from: 13, typed: '열' });
    expect(wikiLinkContext('[[완결]]')).toBeNull();
  });

  it('returns null in the alias segment', () => {
    expect(wikiLinkContext('[[노트|별칭')).toBeNull();
  });

  it('returns null outside any link', () => {
    expect(wikiLinkContext('그냥 텍스트')).toBeNull();
    expect(wikiLinkContext('단일 괄호 [아님')).toBeNull();
  });

  it('completes with empty typed text right after [[', () => {
    expect(wikiLinkContext('[[')).toEqual({ from: 2, typed: '' });
  });
});

describe('noteDisplayName', () => {
  it('strips folders and the .md extension', () => {
    expect(noteDisplayName('프로젝트/아이디어.md')).toBe('아이디어');
    expect(noteDisplayName('Welcome.md')).toBe('Welcome');
  });
});

describe('completionInsert', () => {
  it('closes the link unless ]] already follows the cursor', () => {
    expect(completionInsert('새노트', '')).toBe('새노트]]');
    expect(completionInsert('새노트', ']]')).toBe('새노트');
    expect(completionInsert('새노트', ' 더')).toBe('새노트]]');
  });
});
