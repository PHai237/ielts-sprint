import { useEffect, useState, type ReactNode, type MouseEvent } from 'react';

/** Minimal hash router: works on GitHub Pages without server rewrites. URLs look like #/reading/rp_a1?mode=mock */
export interface Route { path: string; query: URLSearchParams; hash: string }

function parse(): Route {
  const raw = typeof location === 'undefined' ? '' : location.hash.replace(/^#/, '') || '/';
  const [pathAndQuery = '/', hash = ''] = raw.split('#');
  const [path = '/', qs = ''] = pathAndQuery.split('?');
  return { path: path || '/', query: new URLSearchParams(qs), hash };
}

export function useRoute(): Route {
  const [r, setR] = useState(parse);
  useEffect(() => {
    const on = () => { setR(parse()); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}

export function navigate(to: string, replace = false) {
  const url = `#${to}`;
  if (replace) history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  window.scrollTo({ top: 0 });
}

export function match(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean);
  const s = path.split('/').filter(Boolean);
  if (p.length !== s.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = s[i]!;
    if (a.startsWith(':')) out[a.slice(1)] = decodeURIComponent(b);
    else if (a !== b) return null;
  }
  return out;
}

export function Link({ to, children, className, title, onClick }: { to: string; children: ReactNode; className?: string; title?: string; onClick?: () => void }) {
  return (
    <a
      href={`#${to}`}
      className={className}
      title={title}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onClick?.();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
