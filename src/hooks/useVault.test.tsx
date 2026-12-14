// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VaultDocument } from '../types/vault';

// 서버 저장소와 IndexedDB 캐시를 메모리 가짜로 바꿔 훅의 저장 흐름만 검증한다.
const fake = vi.hoisted(() => {
  const state = {
    files: new Map<string, { content: string; revision: number }>(),
    gate: null as Promise<void> | null,
    failWrites: false,
  };
  const toDocument = (path: string): VaultDocument => {
    const file = state.files.get(path)!;
    return { path, name: path, size: file.content.length, modifiedAt: 0, content: file.content, revision: String(file.revision) };
  };
  class FakeRepository {
    readonly kind = 'server' as const;
    readonly name = 'Fake Vault';
    async list() { return [...state.files.keys()].sort().map((path) => toDocument(path)); }
    async listFolders() { return []; }
    async read(path: string) { return toDocument(path); }
    async write(path: string, content: string, expectedRevision?: string) {
      if (state.gate) await state.gate;
      if (state.failWrites) throw new Error('network down');
      const file = state.files.get(path);
      if (expectedRevision && String(file?.revision) !== expectedRevision) throw new Error('409 conflict');
      state.files.set(path, { content, revision: (file?.revision ?? 0) + 1 });
      return toDocument(path);
    }
    async create(path: string, content = '') {
      state.files.set(path, { content, revision: 1 });
      return toDocument(path);
    }
  }
  const noop = async () => undefined;
  const db = {
    transaction: async (_mode: string, _table: unknown, run: () => Promise<void>) => run(),
    notes: { where: () => ({ equals: () => ({ delete: noop }) }), bulkPut: noop, put: noop, delete: noop },
    settings: { get: noop, put: noop },
  };
  return { state, FakeRepository, db };
});

vi.mock('../lib/vault/server', () => ({ ServerVaultRepository: fake.FakeRepository }));
vi.mock('../lib/cache/database', () => ({ db: fake.db }));

const { useVault } = await import('./useVault');
type Vault = ReturnType<typeof useVault>;

let vault: Vault;
let root: Root;

function Harness() {
  // 테스트 하네스: 렌더마다 최신 훅 반환값을 바깥에서 읽을 수 있게 노출한다.
  // eslint-disable-next-line react-hooks/globals
  vault = useVault();
  return null;
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  fake.state.files = new Map([['A.md', { content: 'a', revision: 1 }], ['B.md', { content: 'b', revision: 1 }]]);
  fake.state.gate = null;
  fake.state.failWrites = false;
  root = createRoot(document.createElement('div'));
  await act(async () => root.render(createElement(Harness)));
  await settle();
  expect(vault.activePath).toBe('A.md');
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
});

describe('useVault save flow', () => {
  it('saves edits typed while a save is in flight before switching notes', async () => {
    let release!: () => void;
    fake.state.gate = new Promise((resolve) => { release = resolve; });
    await act(async () => vault.setEditorValue('a1'));
    let firstSave!: Promise<boolean>;
    act(() => { firstSave = vault.saveActive(); });
    await act(async () => vault.setEditorValue('a12'));
    let switching!: Promise<void>;
    act(() => { switching = vault.selectNote('B.md'); });

    fake.state.gate = null;
    release();
    await act(async () => { await firstSave; await switching; });

    expect(fake.state.files.get('A.md')?.content).toBe('a12');
    expect(vault.activePath).toBe('B.md');
  });

  it('keeps unsaved edits and the base revision through a silent reload', async () => {
    await act(async () => vault.setEditorValue('a-local'));
    fake.state.files.set('A.md', { content: 'a-remote', revision: 2 });
    await act(async () => vault.reloadSilently());

    expect(vault.editorValue).toBe('a-local');
    // 기준 리비전이 유지되므로 다른 곳의 변경을 덮어쓰지 않고 충돌로 실패한다.
    let saved!: boolean;
    await act(async () => { saved = await vault.saveActive(); });
    expect(saved).toBe(false);
    expect(fake.state.files.get('A.md')?.content).toBe('a-remote');
  });

  it('asks before discarding edits whose save failed', async () => {
    fake.state.failWrites = true;
    await act(async () => vault.setEditorValue('a-local'));
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);

    await act(async () => vault.selectNote('B.md'));
    expect(confirm).toHaveBeenCalledOnce();
    expect(vault.activePath).toBe('A.md');
    expect(vault.editorValue).toBe('a-local');

    confirm.mockReturnValue(true);
    await act(async () => vault.selectNote('B.md'));
    expect(vault.activePath).toBe('B.md');
  });

  it('blocks closing the tab while edits are unsaved', async () => {
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);

    fake.state.failWrites = true;
    await act(async () => vault.setEditorValue('a-local'));
    const dirty = new Event('beforeunload', { cancelable: true });
    await act(async () => { window.dispatchEvent(dirty); });
    expect(dirty.defaultPrevented).toBe(true);
  });
});
