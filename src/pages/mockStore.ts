import { setState } from '../lib/store';
import { type MockRecord, uid } from '../lib/storage';

export function createMock(): string {
  const id = uid();
  setState((s) => ({ ...s, mocks: [...s.mocks, { id, startedAt: Date.now() }] }));
  return id;
}

export function saveMockPart<K extends 'listening' | 'reading' | 'writing' | 'speaking'>(mockId: string, part: K, data: NonNullable<MockRecord[K]>) {
  setState((s) => ({ ...s, mocks: s.mocks.map((m) => (m.id === mockId ? { ...m, [part]: data } : m)) }));
}

export function deleteMock(mockId: string) {
  setState((s) => ({ ...s, mocks: s.mocks.filter((m) => m.id !== mockId) }));
}
