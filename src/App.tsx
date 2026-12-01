import { useEffect, type ReactElement } from 'react';
import { AppShell, useApplyTheme } from './components/Layout';
import { match, useRoute } from './lib/router';
import { useAppState } from './lib/store';
import { GrammarList, GrammarPointPage } from './pages/Grammar';
import { Dashboard, FormatPage, NotFound, PlanPage, SourcesPage } from './pages/Home';
import { ListeningList, ListeningSessionPage } from './pages/Listening';
import { MistakesPage, RetryPage } from './pages/Mistakes';
import { ReadingList, ReadingPassagePage, ReadingTestPage } from './pages/Reading';
import { DiagnosticPage, MockHub, Onboarding, SettingsPage } from './pages/Setup';
import { MockSpeakingPage, SpeakingList, SpeakingSetPage } from './pages/Speaking';
import { VocabPage } from './pages/Vocab';
import { MockWritingPage, WritingList, WritingTaskPage } from './pages/Writing';

type Page = { el: ReactElement; focus?: boolean };

function resolve(path: string): Page {
  let m: Record<string, string> | null;
  if (path === '/') return { el: <Dashboard /> };
  if (path === '/plan') return { el: <PlanPage /> };
  if (path === '/format') return { el: <FormatPage /> };
  if (path === '/diagnostic') return { el: <DiagnosticPage /> };
  if (path === '/listening') return { el: <ListeningList /> };
  if ((m = match('/listening/:id', path))) return { el: <ListeningSessionPage testId={m.id!} />, focus: true };
  if (path === '/reading') return { el: <ReadingList /> };
  if ((m = match('/reading/p/:id', path))) return { el: <ReadingPassagePage id={m.id!} />, focus: true };
  if ((m = match('/reading/t/:id', path))) return { el: <ReadingTestPage id={m.id!} />, focus: true };
  if (path === '/writing') return { el: <WritingList /> };
  if ((m = match('/writing/:id', path))) return { el: <WritingTaskPage id={m.id!} />, focus: true };
  if (path === '/speaking') return { el: <SpeakingList /> };
  if ((m = match('/speaking/:id', path))) return { el: <SpeakingSetPage id={m.id!} />, focus: true };
  if (path === '/vocab') return { el: <VocabPage /> };
  if (path === '/grammar') return { el: <GrammarList /> };
  if ((m = match('/grammar/:id', path))) return { el: <GrammarPointPage id={m.id!} />, focus: true };
  if (path === '/mistakes') return { el: <MistakesPage /> };
  if (path === '/mistakes/retry') return { el: <RetryPage />, focus: true };
  if (path === '/mock') return { el: <MockHub /> };
  if (path === '/mock/writing') return { el: <MockWritingPage />, focus: true };
  if (path === '/mock/speaking') return { el: <MockSpeakingPage />, focus: true };
  if (path === '/settings') return { el: <SettingsPage /> };
  if (path === '/sources') return { el: <SourcesPage /> };
  return { el: <NotFound /> };
}

export function App() {
  useApplyTheme();
  const route = useRoute();
  const s = useAppState();
  useEffect(() => {
    const t = route.path === '/' ? 'Tổng quan' : route.path.split('/')[1];
    document.title = `VSTEP Sprint B1 · ${t}`;
  }, [route.path]);
  if (!s.onboarded) return <Onboarding />;
  const page = resolve(route.path);
  // key on the full route so pages re-mount cleanly when the URL changes
  const key = `${route.path}?${route.query.toString()}`;
  return page.focus ? <div key={key}>{page.el}</div> : <AppShell path={route.path}><div key={key}>{page.el}</div></AppShell>;
}
