import { useEffect, useState } from 'react';
import { asset } from './base';
import type { GrammarPoint, ListeningPart, ListeningTest, Manifest, ReadingPassage, ReadingTest, SpeakingSet, VocabEntry, WritingPrompt } from './schema';

export interface DataMap {
  manifest: Manifest;
  reading: { passages: ReadingPassage[]; tests: ReadingTest[] };
  listening: { parts: ListeningPart[]; tests: ListeningTest[] };
  writing: WritingPrompt[];
  speaking: SpeakingSet[];
  vocab: VocabEntry[];
  grammar: GrammarPoint[];
}
type Key = keyof DataMap;

const cache = new Map<Key, Promise<unknown>>();
export function loadData<K extends Key>(key: K): Promise<DataMap[K]> {
  let p = cache.get(key);
  if (!p) {
    p = fetch(asset(`data/${key}.json`)).then((r) => {
      if (!r.ok) throw new Error(`Không tải được dữ liệu ${key} (HTTP ${r.status})`);
      return r.json();
    });
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p as Promise<DataMap[K]>;
}

export type Loaded<T> = { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: T };

export function useData<K extends Key>(key: K): Loaded<DataMap[K]> {
  const [s, setS] = useState<Loaded<DataMap[K]>>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    loadData(key).then(
      (data) => { if (alive) setS({ status: 'ready', data }); },
      (e: unknown) => { if (alive) setS({ status: 'error', error: e instanceof Error ? e.message : String(e) }); },
    );
    return () => { alive = false; };
  }, [key]);
  return s;
}
