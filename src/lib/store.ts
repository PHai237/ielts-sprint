import { useSyncExternalStore } from 'react';
import { getState, setState, subscribe, type State } from './storage';

export function useAppState(): State {
  return useSyncExternalStore(subscribe, getState, getState);
}
export { setState };
