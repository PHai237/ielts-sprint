import { qtypeVi } from './qtypes';
import { weaknesses } from './progress';
import type { Settings, Skill, State } from './storage';

/** Asia/Ho_Chi_Minh is UTC+7 all year (no daylight saving). */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function vnDate(ts: number): string {
  return new Date(ts + VN_OFFSET_MS).toISOString().slice(0, 10);
}
export function examTimestamp(s: Pick<Settings, 'examDate' | 'examTime'>): number {
  return Date.parse(`${s.examDate}T${s.examTime || '08:00'}:00+07:00`);
}
export function addDays(date: string, n: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}
export function countdown(now: number, target: number) {
  const ms = Math.max(0, target - now);
  return { ms, days: Math.floor(ms / DAY_MS), hours: Math.floor((ms % DAY_MS) / 3_600_000), minutes: Math.floor((ms % 3_600_000) / 60_000) };
}
export function formatVnDate(date: string): string {
  const [, m, d] = date.split('-');
  const wd = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(`${date}T00:00:00Z`).getUTCDay()];
  return `${wd}, ${d}/${m}`;
}

export interface PlanTask {
  id: string;
  title: string;
  detail?: string;
  skill: Skill | 'mock' | 'review' | 'exam';
  minutes: number;
  route: string;
  optional?: boolean;
  adaptive?: boolean;
  /** ids from src/content/resources.ts: optional extra practice shown under the task */
  extras?: string[];
  /** auto-complete when an attempt of this skill is recorded on the task's date */
  auto?: Skill;
}
export interface PlanDay {
  index: number; // 1..6, 7 = exam day
  date: string;
  title: string;
  focus: string;
  tasks: PlanTask[];
  totalMinutes: number;
  droppedForTime: number;
}

type Template = { title: string; focus: string; tasks: Omit<PlanTask, 'id'>[] };
const TEMPLATES: Template[] = [
  {
    title: 'Kiểm tra đầu vào', focus: 'Làm bài kiểm tra ngắn 5 kỹ năng để biết điểm yếu',
    tasks: [
      { title: 'Bài kiểm tra đầu vào (5 bước)', detail: 'Listening Part 1, Reading 1 bài, 15 câu ngữ pháp, Writing ngắn, Speaking Part 1', skill: 'mock', minutes: 90, route: '/diagnostic' },
      { title: 'Đọc kết quả và sổ lỗi sai', skill: 'review', minutes: 20, route: '/mistakes' },
      { title: 'Làm quen giao diện Reading: highlight, đánh dấu câu', skill: 'reading', minutes: 25, route: '/reading', auto: 'reading', optional: true },
      { title: 'Học 20 từ vựng chủ đề Giáo dục / Công việc', skill: 'vocab', minutes: 20, route: '/vocab', auto: 'vocab', optional: true },
    ],
  },
  {
    title: 'Listening & Reading cơ bản', focus: 'Nghe Part 1–2 (điền form, số, chính tả) và đọc tìm từ khóa',
    tasks: [
      { title: 'Listening Part 1 (form/note completion)', detail: 'Chú ý chính tả, số, số ít/số nhiều', skill: 'listening', minutes: 30, route: '/listening?part=1', auto: 'listening', extras: ['esl-hotel', 'bc-a2-leaving-message'] },
      { title: 'Listening Part 2', skill: 'listening', minutes: 25, route: '/listening?part=2', auto: 'listening', extras: ['bc-a2-transport', 'bc-b1-weather'] },
      { title: 'Reading: 1 bài dễ (TRUE/FALSE/NOT GIVEN, điền từ)', skill: 'reading', minutes: 30, route: '/reading?level=easy', auto: 'reading' },
      { title: 'Ngữ pháp: số nhiều, mạo từ, hòa hợp chủ–vị', skill: 'grammar', minutes: 25, route: '/grammar', auto: 'grammar' },
      { title: 'Từ vựng: flashcard + trắc nghiệm', skill: 'vocab', minutes: 20, route: '/vocab', auto: 'vocab', optional: true },
      { title: 'Ôn lại câu sai hôm nay', skill: 'review', minutes: 15, route: '/mistakes', optional: true },
    ],
  },
  {
    title: 'Reading & Writing Task 2', focus: 'Đọc theo dạng câu hỏi; viết essay 4 đoạn',
    tasks: [
      { title: 'Reading: 2 bài, bấm giờ 20 phút/bài', skill: 'reading', minutes: 50, route: '/reading', auto: 'reading' },
      { title: 'Writing Task 2: phân tích đề + viết 1 bài 40 phút', skill: 'writing', minutes: 60, route: '/writing?task=task2', auto: 'writing' },
      { title: 'Tự chấm bằng checklist + so với bài mẫu band 6', skill: 'writing', minutes: 20, route: '/writing?task=task2' },
      { title: 'Ngữ pháp: thì động từ, từ nối', skill: 'grammar', minutes: 20, route: '/grammar', auto: 'grammar', optional: true },
      { title: 'Ôn lại câu sai', skill: 'review', minutes: 15, route: '/mistakes', optional: true },
    ],
  },
  {
    title: 'Speaking & Writing Task 1', focus: 'Ghi âm Part 1–3; viết Task 1 150 từ',
    tasks: [
      { title: 'Speaking Part 1: ghi âm 8–10 câu', skill: 'speaking', minutes: 20, route: '/speaking', auto: 'speaking' },
      { title: 'Speaking Part 2: cue card (1 phút chuẩn bị, 2 phút nói)', skill: 'speaking', minutes: 25, route: '/speaking', auto: 'speaking' },
      { title: 'Speaking Part 3: 4–5 câu thảo luận', skill: 'speaking', minutes: 20, route: '/speaking', optional: true },
      { title: 'Writing Task 1: viết 1 bài 20 phút + tự chấm', skill: 'writing', minutes: 40, route: '/writing?task=task1', auto: 'writing' },
      { title: 'Listening Part 3', skill: 'listening', minutes: 25, route: '/listening?part=3', auto: 'listening', optional: true, extras: ['bc-b1-worklife'] },
      { title: 'Từ vựng ôn lại', skill: 'vocab', minutes: 15, route: '/vocab', optional: true },
    ],
  },
  {
    title: 'Thi thử & chữa lỗi', focus: 'Một bài thi thử đủ 4 kỹ năng, bấm giờ thật',
    tasks: [
      { title: 'Thi thử Listening (40 câu)', skill: 'listening', minutes: 35, route: '/mock', auto: 'listening' },
      { title: 'Thi thử Reading (60 phút)', skill: 'reading', minutes: 60, route: '/mock', auto: 'reading' },
      { title: 'Thi thử Writing (60 phút)', skill: 'writing', minutes: 60, route: '/mock' },
      { title: 'Thi thử Speaking (11–14 phút)', skill: 'speaking', minutes: 15, route: '/mock' },
      { title: 'Chữa lỗi sai của bài thi thử', skill: 'review', minutes: 40, route: '/mistakes' },
    ],
  },
  {
    title: 'Ôn lỗi sai, từ vựng, ngữ pháp', focus: 'Học nhẹ, củng cố — không học dồn trước ngày thi',
    tasks: [
      { title: 'Luyện lại các câu sai', skill: 'review', minutes: 40, route: '/mistakes' },
      { title: 'Ôn flashcard từ vựng', skill: 'vocab', minutes: 25, route: '/vocab', auto: 'vocab' },
      { title: 'Ngữ pháp: các điểm còn sai', skill: 'grammar', minutes: 20, route: '/grammar', auto: 'grammar' },
      { title: 'Nghe nhẹ 1 part (luyện tập)', skill: 'listening', minutes: 20, route: '/listening', optional: true },
      { title: 'Speaking: khởi động Part 1', skill: 'speaking', minutes: 15, route: '/speaking', optional: true },
      { title: 'Chuẩn bị ngày thi: giấy tờ, địa điểm, giờ đến', skill: 'exam', minutes: 10, route: '/plan#exam' },
    ],
  },
];
/** The day before the exam stays light whatever the daily budget. */
const LAST_DAY_CAP = 150;

export function buildPlan(state: State, now = Date.now()): PlanDay[] {
  const { settings } = state;
  const start = addDays(settings.examDate, -6);
  const today = vnDate(now);
  const weak = weaknesses(state, 3).filter((w) => w.skill === 'reading' || w.skill === 'listening' || w.skill === 'grammar');
  const days: PlanDay[] = TEMPLATES.map((t, i) => {
    const date = addDays(start, i);
    let tasks: PlanTask[] = t.tasks.map((x, j) => ({ ...x, id: `d${i + 1}-${j}` }));
    // adaptive: today and later days 2–4 & 6 get one extra drill on the biggest weakness
    const w = weak[(i + 1) % Math.max(weak.length, 1)];
    if (w && [1, 2, 3, 5].includes(i) && date >= today) {
      const route = w.skill === 'grammar' ? '/grammar' : `/${w.skill}?type=${encodeURIComponent(w.qtype)}`;
      tasks.splice(1, 0, {
        id: `d${i + 1}-weak`, title: `Ưu tiên: ${qtypeVi(w.qtype)} (${w.skill === 'reading' ? 'Reading' : w.skill === 'listening' ? 'Listening' : 'Ngữ pháp'})`,
        detail: `Bạn đang sai ${Math.round(w.errorRate * 100)}% ở dạng này`, skill: w.skill, minutes: 20, route, adaptive: true,
      });
    }
    tasks = tasks.map((task) => /^\/(reading|listening)(\?|$)/.test(task.route) ? { ...task, route: `${task.route}${task.route.includes('?') ? '&' : '?'}reviewed=1` } : task);
    const budget = i === 5 ? Math.min(settings.dailyMinutes, LAST_DAY_CAP) : settings.dailyMinutes;
    let dropped = 0;
    let total = tasks.reduce((n, x) => n + x.minutes, 0);
    // drop optional tasks from the end until the day fits the time budget
    for (let k = tasks.length - 1; k >= 0 && total > budget; k--) {
      if (tasks[k]!.optional) { total -= tasks[k]!.minutes; tasks.splice(k, 1); dropped++; }
    }
    // if still over budget, shrink the remaining tasks proportionally (rounded to 5 minutes, min 10)
    if (total > budget && i === 4) {
      // A timed mock cannot be shortened and still described as a full test.
      let left = budget;
      tasks = tasks.filter((task) => {
        if (task.minutes > left) { dropped++; return false; }
        left -= task.minutes;
        return true;
      });
      total = tasks.reduce((n, x) => n + x.minutes, 0);
    } else if (total > budget) {
      const f = budget / total;
      tasks = tasks.map((x) => ({ ...x, minutes: Math.max(10, Math.round((x.minutes * f) / 5) * 5) }));
      total = tasks.reduce((n, x) => n + x.minutes, 0);
      while (total > budget) {
        const longest = [...tasks].sort((a, b) => b.minutes - a.minutes)[0]!;
        if (longest.minutes > 10) { longest.minutes -= 5; total -= 5; }
        else { total -= tasks.pop()!.minutes; dropped++; }
      }
    }
    return { index: i + 1, date, title: t.title, focus: i === 4 && dropped ? 'Thời gian chỉ đủ thi thử từng kỹ năng. Cần 210 phút để thi đủ 4 kỹ năng và chữa lỗi.' : t.focus, tasks, totalMinutes: total, droppedForTime: dropped };
  });
  days.push({
    index: 7, date: settings.examDate, title: 'Ngày thi', focus: 'Không học bài mới. Ngủ đủ, ăn sáng, đến sớm 30–45 phút.',
    tasks: [{ id: 'd7-0', title: 'Checklist ngày thi', skill: 'exam', minutes: 0, route: '/plan#exam' }], totalMinutes: 0, droppedForTime: 0,
  });
  return days;
}

export function isTaskDone(state: State, day: PlanDay, task: PlanTask): boolean {
  if (state.planDone[task.id]) return true;
  if (!task.auto) return false;
  return state.attempts.some((a) => a.skill === task.auto && vnDate(a.at) === day.date);
}

export function currentDay(days: PlanDay[], now = Date.now()): PlanDay | undefined {
  const today = vnDate(now);
  return days.find((d) => d.date === today) ?? (today < days[0]!.date ? days[0] : undefined);
}
