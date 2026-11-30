// LOCAL-ONLY minimal typings for React 19 (sandbox had no @types/react). CI uses the real @types/react.
declare module 'react' {
  export type ReactNode = ReactElement | string | number | bigint | boolean | null | undefined | Iterable<ReactNode>;
  export interface ReactElement { type: unknown; props: unknown; key: string | null }
  export type Key = string | number;
  export type SetStateAction<S> = S | ((prev: S) => S);
  export type Dispatch<A> = (value: A) => void;
  export function useState<S>(initial: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
  export function useState<S = undefined>(): [S | undefined, Dispatch<SetStateAction<S | undefined>>];
  export function useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void;
  export function useLayoutEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void;
  export function useMemo<T>(factory: () => T, deps: readonly unknown[]): T;
  export function useCallback<T extends (...args: never[]) => unknown>(cb: T, deps: readonly unknown[]): T;
  export interface RefObject<T> { current: T }
  export function useRef<T>(initial: T): RefObject<T>;
  export function useRef<T>(initial: T | null): RefObject<T | null>;
  export function useSyncExternalStore<T>(subscribe: (cb: () => void) => () => void, get: () => T, getServer?: () => T): T;
  export const StrictMode: (p: { children?: ReactNode }) => ReactElement;
  export interface SyntheticEvent<T = Element> { currentTarget: T; target: EventTarget & T; preventDefault(): void; stopPropagation(): void }
  export interface MouseEvent<T = Element> extends SyntheticEvent<T> { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }
  export interface KeyboardEvent<T = Element> extends SyntheticEvent<T> { key: string }
  export interface ChangeEvent<T = Element> extends SyntheticEvent<T> { target: EventTarget & T }
  export type CSSProperties = Record<string, string | number | undefined>;
}
declare module 'react/jsx-runtime' {
  export const jsx: unknown; export const jsxs: unknown; export const Fragment: unknown;
}
declare module 'react-dom/client' {
  export function createRoot(el: Element): { render(node: import('react').ReactNode): void };
}
declare namespace JSX {
  type Element = import('react').ReactElement;
  interface ElementChildrenAttribute { children: {} }
  interface IntrinsicAttributes { key?: import('react').Key | null | undefined }
  interface IntrinsicElements { [tag: string]: Record<string, unknown> & { onChange?: (e: { target: HTMLInputElement & HTMLSelectElement & HTMLTextAreaElement; currentTarget: HTMLInputElement & HTMLSelectElement & HTMLTextAreaElement }) => void; onClick?: (e: import('react').MouseEvent<HTMLAnchorElement & HTMLButtonElement & HTMLDivElement>) => void; onKeyDown?: (e: import('react').KeyboardEvent<HTMLElement>) => void; onTimeUpdate?: (e: { currentTarget: HTMLAudioElement }) => void; onLoadedMetadata?: (e: { currentTarget: HTMLAudioElement }) => void; ref?: unknown } }
}
