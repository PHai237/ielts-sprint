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
  index: number; // 1..5 study days, 7 = exam day
  date: string;
  title: string;
  focus: string;
  tasks: PlanTask[];
  totalMinutes: number;
  droppedForTime: number;
}

type Template = { key: string; title: string; focus: string; tasks: Omit<PlanTask, 'id'>[] };

/**
 * Five VSTEP.3-5 study days (the sixth is exam day). `extras` are ids from src/content/resources.ts (links only).
 * Task ids are `<template key>-<n>`, so a task keeps its id when the plan is compressed or the exam date moves.
 */
const TEMPLATES: Template[] = [
  {
    key: 'd1', title: 'Làm quen VSTEP & kiểm tra đầu vào', focus: 'Nắm cấu trúc đề VSTEP.3-5, làm bài kiểm tra ngắn, học khung bài Writing và Speaking',
    tasks: [
      { title: 'Đọc cấu trúc đề VSTEP.3-5 và cách tính điểm', detail: '4 kỹ năng, thang 0–10, B1 = 4.0–5.5', skill: 'review', minutes: 15, route: '/format', extras: ['vnu-format', 'vnu-sample'] },
      { title: 'Bài kiểm tra đầu vào (5 bước)', detail: 'Listening 5 đoạn ngắn, Reading 1 bài, ngữ pháp, Writing Task 1, Speaking Part 1', skill: 'mock', minutes: 60, route: '/diagnostic' },
      { title: 'Học khung bài Writing: email (Task 1) và essay (Task 2)', detail: 'Đọc hướng dẫn phân tích đề, dàn ý, câu mẫu B1', skill: 'writing', minutes: 30, route: '/writing?task=task1', extras: ['aoe-writing'] },
      { title: 'Học khung bài Speaking: Part 1, 2, 3', detail: 'Xem sơ đồ ý tưởng và cấu trúc chọn giải pháp', skill: 'speaking', minutes: 25, route: '/speaking' },
      { title: 'Đọc kết quả và sổ lỗi sai', skill: 'review', minutes: 15, route: '/mistakes', optional: true },
      { title: 'Học 20 từ vựng', skill: 'vocab', minutes: 20, route: '/vocab', auto: 'vocab', optional: true },
    ],
  },
  {
    key: 'd2', title: 'Listening Part 1–2 & Reading tìm thông tin', focus: 'Nghe thông báo/hội thoại ngắn; đọc nhanh, tìm từ khóa và bằng chứng',
    tasks: [
      { title: 'Listening Part 1: 8 đoạn nghe ngắn', detail: 'Đọc trước câu hỏi, gạch từ khóa, chú ý từ phủ định và số', skill: 'listening', minutes: 30, route: '/listening?part=1', auto: 'listening', extras: ['bc-a2-transport', 'esl-hotel', 'aoe-listening'] },
      { title: 'Listening Part 2: 3 hội thoại', detail: 'Mỗi hội thoại 4 câu: ý chính, chi tiết, thái độ', skill: 'listening', minutes: 30, route: '/listening?part=2', auto: 'listening', extras: ['bc-b1-customer', 'bc-b1-chemist'] },
      { title: 'Reading: 2 bài, mỗi bài ~15 phút (tìm thông tin và từ khóa)', detail: 'Làm câu hỏi theo thứ tự, tô sáng từ khóa, xem bằng chứng sau khi nộp', skill: 'reading', minutes: 40, route: '/reading', auto: 'reading', extras: ['aoe-reading'] },
      { title: 'Ngữ pháp: thì, mạo từ, số ít/số nhiều', skill: 'grammar', minutes: 20, route: '/grammar', auto: 'grammar' },
      { title: 'Từ vựng: flashcard + trắc nghiệm', skill: 'vocab', minutes: 20, route: '/vocab', auto: 'vocab', optional: true },
      { title: 'Ôn lại câu sai hôm nay', skill: 'review', minutes: 15, route: '/mistakes', optional: true },
    ],
  },
  {
    key: 'd3', title: 'Writing Task 1–2 & Speaking Part 2', focus: 'Viết email ~120 từ và essay ~250 từ; luyện chọn giải pháp và nêu lý do',
    tasks: [
      { title: 'Writing Task 1: viết 1 email ~120 từ (20 phút) + tự chấm', detail: 'Xác định người nhận, đủ 3 ý, giọng văn đúng', skill: 'writing', minutes: 35, route: '/writing?task=task1', auto: 'writing', extras: ['aoe-writing'] },
      { title: 'Writing Task 2: viết 1 essay ~250 từ (40 phút) + so với bài mẫu B1', detail: 'Mở bài – 2 thân bài (lý do + ví dụ) – kết bài', skill: 'writing', minutes: 60, route: '/writing?task=task2', auto: 'writing' },
      { title: 'Speaking Part 2: chọn 1 trong 3 giải pháp và giải thích', detail: 'Nêu lựa chọn, 2 lý do, vì sao hai phương án còn lại kém hơn', skill: 'speaking', minutes: 30, route: '/speaking', auto: 'speaking', extras: ['aoe-speaking'] },
      { title: 'Listening Part 3: bài nói/bài giảng', skill: 'listening', minutes: 30, route: '/listening?part=3', auto: 'listening', optional: true, extras: ['bc-b1-worklife', 'bc-b1-lecture'] },
      { title: 'Ôn lại câu sai', skill: 'review', minutes: 15, route: '/mistakes', optional: true },
    ],
  },
  {
    key: 'd4', title: 'Thi thử đủ 4 kỹ năng & chữa lỗi', focus: 'Một bài thi thử VSTEP đủ 4 kỹ năng theo thời gian thật, rồi chữa lỗi bằng tiếng Việt',
    tasks: [
      { title: 'Thi thử Listening (35 câu, ~40 phút)', skill: 'listening', minutes: 40, route: '/mock', auto: 'listening' },
      { title: 'Thi thử Reading (40 câu, 60 phút)', skill: 'reading', minutes: 60, route: '/mock', auto: 'reading' },
      { title: 'Thi thử Writing (2 bài, 60 phút)', skill: 'writing', minutes: 60, route: '/mock' },
      { title: 'Thi thử Speaking (3 phần, 12 phút)', skill: 'speaking', minutes: 15, route: '/mock' },
      { title: 'Chữa lỗi sai của bài thi thử', detail: 'Đọc lời giải tiếng Việt, xem bằng chứng, ghi lỗi lặp lại', skill: 'review', minutes: 35, route: '/mistakes' },
    ],
  },
  {
    key: 'd5', title: 'Ôn nhẹ: Speaking Part 3, từ vựng, ngữ pháp, sổ lỗi sai', focus: 'Học nhẹ, củng cố — không học dồn trước ngày thi',
    tasks: [
      { title: 'Speaking Part 3: phát triển chủ đề + câu hỏi thêm', detail: 'Dùng sơ đồ ý tưởng, thêm ý riêng, trả lời câu hỏi follow-up', skill: 'speaking', minutes: 25, route: '/speaking', auto: 'speaking' },
      { title: 'Luyện lại các câu sai', skill: 'review', minutes: 35, route: '/mistakes' },
      { title: 'Ôn flashcard từ vựng', skill: 'vocab', minutes: 20, route: '/vocab', auto: 'vocab' },
      { title: 'Ngữ pháp: các điểm còn sai', skill: 'grammar', minutes: 20, route: '/grammar', auto: 'grammar' },
      { title: 'Nghe nhẹ 1 part (luyện tập)', skill: 'listening', minutes: 20, route: '/listening', optional: true, extras: ['elllo-typical-day'] },
      { title: 'Chuẩn bị ngày thi: giấy tờ, địa điểm, giờ đến', skill: 'exam', minutes: 10, route: '/plan#exam' },
    ],
  },
];
const MOCK_KEY = 'd4';
/** The day before the exam stays light whatever the daily budget. */
const LAST_DAY_CAP = 150;
/** How the five templates are merged when fewer than five study days are left (a late start or a closer exam date). */
const GROUPS: Record<number, number[][]> = {
  5: [[0], [1], [2], [3], [4]],
  4: [[0, 1], [2], [3], [4]],
  3: [[0, 1, 2], [3], [4]],
  2: [[0, 1, 2], [3, 4]],
  1: [[2, 4]],
};

/** First study day: today, but never earlier than five days before the exam and never later than the day before it. */
export function computePlanStart(today: string, examDate: string): string {
  const earliest = addDays(examDate, -5);
  const latest = addDays(examDate, -1);
  return today <= earliest ? earliest : today >= latest ? latest : today;
}

export function buildPlan(state: State, now = Date.now()): PlanDay[] {
  const { settings } = state;
  const today = vnDate(now);
  const exam = settings.examDate;
  const saved = settings.planStart && settings.planStart >= addDays(exam, -5) && settings.planStart < exam ? settings.planStart : undefined;
  const start = saved ?? computePlanStart(today, exam);
  // no stored start and the exam day has come: there are no study days left, only the exam day
  const n = !saved && today >= exam ? 0 : Math.min(5, Math.max(0, daysBetween(start, exam)));
  const weak = weaknesses(state, 3).filter((w) => w.skill === 'reading' || w.skill === 'listening' || w.skill === 'grammar');
  const groups = n > 0 ? GROUPS[n]! : [];
  const days: PlanDay[] = groups.map((idxs, i) => {
    const date = addDays(start, i);
    const tpls = idxs.map((k) => TEMPLATES[k]!);
    let tasks: PlanTask[] = tpls.flatMap((t) => t.tasks.map((x, j) => ({ ...x, id: `${t.key}-${j}` })));
    const hasMock = tpls.some((t) => t.key === MOCK_KEY);
    // adaptive: today's and later study days (except the mock day and the last day) get one extra drill on the biggest weakness
    const w = weak[(i + 1) % Math.max(weak.length, 1)];
    if (w && !hasMock && date >= today && i < groups.length - 1) {
      const route = w.skill === 'grammar' ? '/grammar' : `/${w.skill}?type=${encodeURIComponent(w.qtype)}`;
      tasks.splice(1, 0, {
        id: `${tpls[0]!.key}-weak`, title: `Ưu tiên: ${qtypeVi(w.qtype)} (${w.skill === 'reading' ? 'Reading' : w.skill === 'listening' ? 'Listening' : 'Ngữ pháp'})`,
        detail: `Bạn đang sai ${Math.round(w.errorRate * 100)}% ở dạng này`, skill: w.skill, minutes: 20, route, adaptive: true,
      });
    }
    const budget = i === groups.length - 1 ? Math.min(settings.dailyMinutes, LAST_DAY_CAP) : settings.dailyMinutes;
    let dropped = 0;
    let total = tasks.reduce((sum, x) => sum + x.minutes, 0);
    // drop optional tasks from the end until the day fits the time budget
    for (let k = tasks.length - 1; k >= 0 && total > budget; k--) {
      if (tasks[k]!.optional) { total -= tasks[k]!.minutes; tasks.splice(k, 1); dropped++; }
    }
    if (total > budget && hasMock) {
      // A timed mock cannot be shortened and still described as a full test.
      let left = budget;
      tasks = tasks.filter((task) => {
        if (task.minutes > left) { dropped++; return false; }
        left -= task.minutes;
        return true;
      });
      total = tasks.reduce((sum, x) => sum + x.minutes, 0);
    } else if (total > budget) {
      const f = budget / total;
      tasks = tasks.map((x) => ({ ...x, minutes: Math.max(10, Math.round((x.minutes * f) / 5) * 5) }));
      total = tasks.reduce((sum, x) => sum + x.minutes, 0);
      while (total > budget) {
        const longest = [...tasks].sort((a, b) => b.minutes - a.minutes)[0]!;
        if (longest.minutes > 10) { longest.minutes -= 5; total -= 5; }
        else { total -= tasks.pop()!.minutes; dropped++; }
      }
    }
    return {
      index: i + 1, date, title: tpls.map((t) => t.title).join(' + '),
      focus: hasMock && dropped ? 'Thời gian chỉ đủ thi thử từng kỹ năng. Cần khoảng 210 phút để thi đủ 4 kỹ năng và chữa lỗi.' : tpls.map((t) => t.focus).join('. '),
      tasks, totalMinutes: total, droppedForTime: dropped,
    };
  });
  days.push({
    index: 7, date: exam, title: 'Ngày thi', focus: 'Không học bài mới. Ngủ đủ, ăn sáng, đến sớm 30–45 phút.',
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
