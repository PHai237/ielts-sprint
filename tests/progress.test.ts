import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDays, buildPlan, countdown, examTimestamp, isTaskDone, vnDate } from '../src/lib/plan';
import { recordAttempt, weaknesses } from '../src/lib/progress';
import { gradeAnswer } from '../src/lib/scoring';
import { emptyState, exportState, migrate, parseImport } from '../src/lib/storage';
import { formatClock, makeDeadline, remainingSec } from '../src/lib/timer';

const q = (id: string, qtype: string, accepted: string[]) => ({ id, qtype, prompt: `prompt ${id}`, accepted, format: 'text' as const });
const graded = (id: string, qtype: string, accepted: string[], given: string) => {
  const qq = q(id, qtype, accepted);
  return { q: qq, result: gradeAnswer(qq, given) };
};

describe('mistake notebook', () => {
  it('stores every wrong answer with skill, type, answers and timestamp', () => {
    const s = recordAttempt(emptyState(), { skill: 'reading', refId: 'p1', title: 'P1', mode: 'practice' }, [
      graded('a', 'sentence_completion', ['river'], 'rivers'),
      graded('b', 'sentence_completion', ['sea'], 'sea'),
    ], 1000);
    const m = s.mistakes.a!;
    assert.equal(m.skill, 'reading');
    assert.equal(m.qtype, 'sentence_completion');
    assert.equal(m.given, 'rivers');
    assert.deepEqual(m.correct, ['river']);
    assert.ok(m.diagnoses.includes('plural'));
    assert.equal(m.firstAt, 1000);
    assert.equal(m.status, 'open');
    assert.equal(s.mistakes.b, undefined);
    assert.equal(s.attempts[0]!.correct, 1);
    assert.deepEqual(s.attempts[0]!.byType.sentence_completion, [1, 2]);
  });
  it('counts repeats and marks a mistake fixed after a correct retry', () => {
    let s = emptyState();
    const meta = { skill: 'listening' as const, refId: 'x', title: 'x', mode: 'practice' as const };
    s = recordAttempt(s, meta, [graded('a', 'form_completion', ['okafor'], 'okafur')], 1);
    s = recordAttempt(s, meta, [graded('a', 'form_completion', ['okafor'], 'okafer')], 2);
    assert.equal(s.mistakes.a!.count, 2);
    assert.equal(s.mistakes.a!.firstAt, 1);
    s = recordAttempt(s, { ...meta, mode: 'retry' }, [graded('a', 'form_completion', ['okafor'], 'Okafor')], 3);
    assert.equal(s.mistakes.a!.status, 'fixed');
    assert.equal(s.mistakes.a!.count, 2);
  });
});

describe('adaptive priorities', () => {
  it('ranks the question type with the highest error rate first and ignores tiny samples', () => {
    let s = emptyState();
    const meta = { skill: 'reading' as const, refId: 'p', title: 'p', mode: 'practice' as const };
    const items = [
      ...Array.from({ length: 6 }, (_, i) => graded(`tf${i}`, 'true_false_not_given', ['TRUE'], i < 4 ? 'x' : 'TRUE')),
      ...Array.from({ length: 6 }, (_, i) => graded(`sc${i}`, 'sentence_completion', ['a'], i < 1 ? 'b' : 'a')),
      graded('mh', 'matching_headings', ['i'], 'ii'),
    ];
    s = recordAttempt(s, meta, items);
    const w = weaknesses(s);
    assert.equal(w[0]!.qtype, 'true_false_not_given');
    assert.ok(!w.some((x) => x.qtype === 'matching_headings'));
  });
});

describe('VSTEP quick plan', () => {
  const state = () => migrate({ settings: { examDate: '2026-12-06', examTime: '08:00', dailyMinutes: 210 } });
  const DEC1 = Date.parse('2026-12-01T05:00:00Z'); // 12:00 on 01/12 in Vietnam
  it('default: five study days 01/12–05/12 and exam day 06/12, in the order of the brief', () => {
    const p = buildPlan(state(), DEC1);
    assert.equal(p.length, 6);
    assert.deepEqual(p.map((d) => d.date), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    assert.match(p[0]!.title, /Làm quen VSTEP/);
    assert.match(p[1]!.title, /Listening Part 1–2/);
    assert.match(p[2]!.title, /Writing Task 1–2 & Speaking Part 2/);
    assert.match(p[3]!.title, /Thi thử đủ 4 kỹ năng/);
    assert.match(p[4]!.title, /Speaking Part 3/);
    assert.equal(p[5]!.title, 'Ngày thi');
  });
  it('contains no IELTS-specific strategy', () => {
    const text = JSON.stringify(buildPlan(state(), DEC1));
    assert.ok(!/IELTS|TRUE\/FALSE|matching headings|band|Academic|General Training|cue card|Task 1 biểu đồ/i.test(text));
  });
  it('is computed from today and the exam date: late start compresses, exam moved extends to five days', () => {
    const at = (iso: string, exam: string) => buildPlan(migrate({ settings: { examDate: exam, dailyMinutes: 240 } }), Date.parse(iso));
    const dec3 = at('2026-12-03T05:00:00Z', '2026-12-06');
    assert.equal(dec3.length, 4);
    assert.equal(dec3[0]!.date, '2026-12-03');
    assert.ok(dec3.some((d) => d.tasks.some((t) => /Thi thử Listening/.test(t.title))), 'the mock day survives compression');
    assert.equal(at('2026-12-05T05:00:00Z', '2026-12-06').length, 2);
    assert.equal(at('2026-12-07T05:00:00Z', '2026-12-06').length, 1); // exam day passed: only the exam day is left
    const early = at('2026-11-20T05:00:00Z', '2026-12-20');
    assert.equal(early.length, 6);
    assert.equal(early[0]!.date, '2026-12-15');
  });
  it('a stored plan start keeps earlier days visible after the first day', () => {
    const s = migrate({ settings: { examDate: '2026-12-06', planStart: '2026-12-01' } });
    const p = buildPlan(s, Date.parse('2026-12-04T05:00:00Z'));
    assert.equal(p[0]!.date, '2026-12-01');
    assert.equal(p.length, 6);
  });
  it('task ids stay stable when the plan is compressed (completed tasks are kept)', () => {
    const full = buildPlan(state(), DEC1).flatMap((d) => d.tasks.map((t) => t.id));
    const compressed = buildPlan(migrate({ settings: { examDate: '2026-12-06', dailyMinutes: 300 } }), Date.parse('2026-12-03T05:00:00Z')).flatMap((d) => d.tasks.map((t) => t.id));
    for (const id of compressed.filter((x) => !x.endsWith('weak'))) assert.ok(full.includes(id), id);
  });
  it('fits each day into the daily time budget and keeps the day before the exam light', () => {
    const s = state();
    s.settings.dailyMinutes = 120;
    const p = buildPlan(s, DEC1);
    for (const d of p.slice(0, 5)) assert.ok(d.totalMinutes <= 125, `${d.date} ${d.totalMinutes}`);
    const s2 = state();
    s2.settings.dailyMinutes = 300;
    assert.ok(buildPlan(s2, DEC1)[4]!.totalMinutes <= 150);
  });
  it('adds a drill for the biggest weakness on the next study days', () => {
    let s = state();
    s = recordAttempt(s, { skill: 'reading', refId: 'p', title: 'p', mode: 'practice' }, Array.from({ length: 5 }, (_, i) => graded(`m${i}`, 'vocab_context', ['A'], 'B')));
    const p = buildPlan(s, DEC1);
    assert.ok(p.slice(0, 3).some((d) => d.tasks.some((t) => t.adaptive && t.route.includes('vocab_context'))));
  });
  it('respects all supported budgets without shortening timed mocks', () => {
    for (let budget = 60; budget <= 300; budget += 15) {
      const s = state();
      s.settings.dailyMinutes = budget;
      const days = buildPlan(s, DEC1);
      for (const day of days) assert.ok(day.totalMinutes <= budget, `${budget}: ${day.date}`);
      const mock = days[3]!;
      for (const task of mock.tasks) {
        if (task.title.includes('Reading')) assert.equal(task.minutes, 60);
        if (task.title.includes('Writing')) assert.equal(task.minutes, 60);
        if (task.title.includes('Listening')) assert.equal(task.minutes, 40);
      }
      if (budget < 210) assert.match(mock.focus, /từng kỹ năng/);
    }
  });
  it('auto-completes a task when an attempt of that skill happens on that Vietnam date', () => {
    let s = migrate({ settings: { examDate: '2026-12-06', planStart: '2026-12-01' } });
    const at = Date.parse('2026-12-02T16:30:00Z'); // 23:30 on 02/12 in Vietnam
    s = recordAttempt(s, { skill: 'listening', refId: 'x', title: 'x', mode: 'practice' }, [graded('a', 'x', ['a'], 'a')], at);
    const p = buildPlan(s, at);
    const day2 = p.find((d) => d.date === '2026-12-02')!;
    assert.ok(isTaskDone(s, day2, day2.tasks.find((t) => t.auto === 'listening')!));
  });
  it('every day links its tasks to external practice where the brief asks for it', () => {
    const extras = buildPlan(state(), DEC1).flatMap((d) => d.tasks.flatMap((t) => t.extras ?? []));
    assert.ok(extras.includes('vnu-sample') && extras.includes('aoe-listening') && extras.includes('aoe-reading') && extras.includes('aoe-writing') && extras.includes('aoe-speaking'));
  });
});

describe('time helpers (Asia/Ho_Chi_Minh)', () => {
  it('converts UTC to the Vietnamese calendar date', () => {
    assert.equal(vnDate(Date.parse('2026-11-30T17:30:00Z')), '2026-12-01');
    assert.equal(addDays('2026-12-06', -6), '2026-11-30');
  });
  it('counts down to the exam start in Vietnam time', () => {
    const t = examTimestamp({ examDate: '2026-12-06', examTime: '08:00' });
    assert.equal(new Date(t).toISOString(), '2026-12-06T01:00:00.000Z');
    const c = countdown(Date.parse('2026-11-30T04:21:00Z'), t);
    assert.equal(c.days, 5);
    assert.equal(c.hours, 20);
  });
  it('deadline timers do not drift: remaining time comes from the clock', () => {
    const d = makeDeadline(3600, 0);
    assert.equal(remainingSec(d, 0), 3600);
    assert.equal(remainingSec(d, 1_800_000), 1800); // e.g. after the tab slept for 30 minutes
    assert.equal(remainingSec(d, 9_999_999), 0);
    assert.equal(formatClock(3599), '59:59');
    assert.equal(formatClock(3600), '1:00:00');
  });
});

describe('progress export / import', () => {
  it('round-trips through JSON with a schema version', () => {
    let s = emptyState();
    s = recordAttempt(s, { skill: 'grammar', refId: 'g', title: 'g', mode: 'practice' }, [graded('a', 'x', ['a'], 'b')]);
    const back = parseImport(exportState(s));
    assert.equal(back.attempts.length, 1);
    assert.equal(back.mistakes.a!.given, 'b');
  });
  it('rejects files from other apps or newer versions', () => {
    assert.throws(() => parseImport('{"hello":1}'));
    assert.throws(() => parseImport('not json'));
    assert.throws(() => parseImport(JSON.stringify({ app: 'ielts-sprint', version: 99, exportedAt: '', state: { version: 99, settings: {}, attempts: [], mistakes: {} } })));
  });
  it('restores an in-progress attempt (answers + deadline) after reload', () => {
    const s = emptyState();
    s.inProgress.k = { key: 'k', route: '/reading/p', title: 'p', answers: { q1: 'river' }, flags: ['q2'], deadline: 123, startedAt: 1 };
    const back = migrate(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(back.inProgress.k!.answers, { q1: 'river' });
    assert.equal(back.inProgress.k!.deadline, 123);
  });
  it('rejects malformed settings and nested state before replacing progress', () => {
    for (const patch of [ { settings: { examDate: '2026-02-31' } }, { mocks: [{}] }, { inProgress: [] }, { vocab: { x: { box: 99, due: 0 } } }, { writing: { x: { text: 12 } } } ]) {
      const file = JSON.parse(exportState(emptyState()));
      Object.assign(file.state, patch);
      assert.throws(() => parseImport(JSON.stringify(file)));
    }
  });
});
