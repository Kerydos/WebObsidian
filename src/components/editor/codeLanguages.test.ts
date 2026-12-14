import { describe, expect, it } from 'vitest';
import { findCodeLanguage } from './codeLanguages';

describe('findCodeLanguage', () => {
  it('resolves full language names', () => {
    expect(findCodeLanguage('javascript')?.name.toLowerCase()).toBe('javascript');
    expect(findCodeLanguage('Python')?.name.toLowerCase()).toBe('python');
  });

  it('resolves common aliases', () => {
    expect(findCodeLanguage('js')?.name.toLowerCase()).toBe('javascript');
    expect(findCodeLanguage('ts')?.name.toLowerCase()).toBe('typescript');
    expect(findCodeLanguage('sh')?.name.toLowerCase()).toBe('shell');
  });

  it('returns undefined for unknown or missing languages', () => {
    expect(findCodeLanguage('madeuplang')).toBeUndefined();
    expect(findCodeLanguage()).toBeUndefined();
    expect(findCodeLanguage('   ')).toBeUndefined();
  });
});
