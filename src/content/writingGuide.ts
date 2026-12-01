/** Original Vietnamese guidance (CC0) for VSTEP.3-5 Writing at B1 level. Kept short on purpose. */
export type TaskKind = 'vstep_task1' | 'vstep_task2';

export const TASK_INFO: Record<TaskKind, { label: string; minutes: number; words: number; weight: string }> = {
  vstep_task1: { label: 'Task 1 · Email/thư', minutes: 20, words: 120, weight: '1/3 điểm Writing' },
  vstep_task2: { label: 'Task 2 · Essay', minutes: 40, words: 250, weight: '2/3 điểm Writing' },
};

export const ANALYSE: Record<TaskKind, string[]> = {
  vstep_task1: [
    'Xác định NGƯỜI NHẬN: bạn thân, người quen (thầy cô, hàng xóm) hay người lạ (quản lý, cửa hàng). Từ đó chọn giọng: informal / semi-formal / formal.',
    'Xác định MỤC ĐÍCH thư: xin thông tin, cảm ơn, xin lỗi, mời, khiếu nại, xin lời khuyên hay trả lời thư. Nói rõ mục đích ngay câu đầu.',
    'Gạch chân 3 ý bắt buộc (bullet points trong đề). Mỗi ý một đoạn hoặc ít nhất 1–2 câu; thiếu ý là mất điểm hoàn thành yêu cầu.',
    'Chỉ cần khoảng 120 từ: đừng viết quá dài, đừng quá ngắn (dưới ~100 từ thường thiếu ý).',
  ],
  vstep_task2: [
    'Gạch chân CHỦ ĐỀ và CÂU HỎI cuối đề. Xác định dạng: agree/disagree (opinion), discuss both views, advantages/disadvantages, hay causes/problems + solutions.',
    'Trả lời ĐÚNG và ĐỦ các phần của câu hỏi. Đề có hai câu hỏi thì thân bài phải có hai phần.',
    'Nêu quan điểm rõ ràng ở mở bài và giữ nguyên đến kết bài; không đổi ý giữa chừng.',
    'Mỗi thân bài: 1 ý chính + giải thích + 1 ví dụ cụ thể. Hai ý phát triển tốt hơn bốn ý sơ sài. Mục tiêu khoảng 250 từ.',
  ],
};

export const STRUCTURE: Record<TaskKind, { part: string; how: string }[]> = {
  vstep_task1: [
    { part: 'Lời chào', how: 'Formal: Dear Sir or Madam, / Dear Mr Brown,  ·  Informal: Hi Sam, / Dear Anna,' },
    { part: 'Mở đầu (1–2 câu)', how: 'Nêu mục đích: I am writing to … / Thanks a lot for … / I am so sorry that …' },
    { part: 'Thân bài (mỗi ý bắt buộc 2–3 câu)', how: 'Mỗi bullet point một đoạn ngắn, có chi tiết cụ thể (ngày, tên, lý do).' },
    { part: 'Kết thư', how: 'Formal: I look forward to hearing from you. Yours faithfully, + tên  ·  Informal: Write soon! Best wishes, + tên' },
  ],
  vstep_task2: [
    { part: 'Mở bài (2 câu)', how: 'Câu 1: viết lại đề bằng từ của bạn. Câu 2: nêu quan điểm hoặc nội dung bài sẽ bàn.' },
    { part: 'Thân bài 1 (4–5 câu)', how: 'Câu chủ đề → giải thích → ví dụ → câu chốt.' },
    { part: 'Thân bài 2 (4–5 câu)', how: 'Ý thứ hai (hoặc phía còn lại của đề), cùng cấu trúc.' },
    { part: 'Kết bài (1–2 câu)', how: 'In conclusion, … nhắc lại quan điểm, không thêm ý mới.' },
  ],
};

/** Simple B1 sentence frames and how to add a reason and an example. */
export const B1_FRAMES: { use: string; frames: string[] }[] = [
  { use: 'Nêu ý kiến', frames: ['I think that …', 'In my opinion, …', 'I strongly agree/disagree because …'] },
  { use: 'Đưa lý do', frames: ['This is because …', 'The main reason is that …', 'One reason is that … Another reason is that …'] },
  { use: 'Đưa ví dụ', frames: ['For example, …', 'For instance, …', '… such as A and B.'] },
  { use: 'Nêu kết quả', frames: ['As a result, …', 'Therefore, …', 'so + mệnh đề (It was raining, so we stayed at home.)'] },
  { use: 'Đối lập', frames: ['However, …', 'Although …, …', 'On the other hand, …'] },
  { use: 'Yêu cầu lịch sự (thư)', frames: ['Could you tell me …?', 'I would be grateful if you could …', 'Would you like to …?'] },
];

export const REASON_EXAMPLE = [
  'Quy tắc 3 bước cho mỗi ý: (1) Câu chủ đề nêu ý. (2) Câu giải thích vì sao (because / This means that …). (3) Một ví dụ cụ thể (For example, …) lấy từ đời sống của bạn hoặc người quen.',
  'Ví dụ: “Learning English helps people find better jobs. This is because many companies work with foreign customers. For example, my cousin got a job at a hotel because she speaks English well.”',
  'Đừng chỉ viết ý chung chung (“It is good for everyone”). Thêm người, nơi chốn, con số nhỏ để bài cụ thể và dễ tin hơn.',
];

export const LINKERS: { use: string; words: string }[] = [
  { use: 'Thêm ý', words: 'In addition, … / Also, … / Moreover, …' },
  { use: 'Đối lập', words: 'However, … / Although …, … / On the other hand, …' },
  { use: 'Nguyên nhân', words: 'because + mệnh đề / because of + danh từ / This is because …' },
  { use: 'Kết quả', words: 'As a result, … / Therefore, … / so + mệnh đề' },
  { use: 'Ví dụ', words: 'For example, … / such as + danh từ' },
  { use: 'Thứ tự', words: 'First of all, … / Second, … / Finally, …' },
  { use: 'Kết luận', words: 'In conclusion, … / To sum up, …' },
];

/** Typical B1 mistakes of Vietnamese learners. */
export const COMMON_ERRORS: { wrong: string; right: string; why: string }[] = [
  { wrong: 'Nowadays, people is using phones more.', right: 'Nowadays, people are using phones more.', why: '“people” là số nhiều → are.' },
  { wrong: 'The number of student increased.', right: 'The number of students increased.', why: 'Sau “the number of” cần danh từ số nhiều.' },
  { wrong: 'It is cheap, it is good.', right: 'It is cheap, and it is good. / It is cheap. Also, it is good.', why: 'Không nối hai câu hoàn chỉnh chỉ bằng dấu phẩy.' },
  { wrong: 'Although it is cheap, but it is slow.', right: 'Although it is cheap, it is slow.', why: 'Không dùng although và but cùng lúc.' },
  { wrong: 'I am agree with this opinion.', right: 'I agree with this opinion.', why: 'agree là động từ thường, không đi với am/is/are.' },
  { wrong: 'He go to school by bus.', right: 'He goes to school by bus.', why: 'Chủ ngữ số ít ở hiện tại đơn → thêm -s/-es.' },
  { wrong: 'Yesterday I go to the party.', right: 'Yesterday I went to the party.', why: 'Mốc quá khứ → quá khứ đơn.' },
  { wrong: 'I look forward to hear from you.', right: 'I look forward to hearing from you.', why: 'look forward to + V-ing (to là giới từ).' },
  { wrong: 'I would like to know about the price of the course?', right: 'I would like to know the price of the course.', why: 'Câu trần thuật dùng dấu chấm, không dùng dấu hỏi.' },
  { wrong: 'This problem make people stress.', right: 'This problem makes people stressed.', why: 'Chủ ngữ số ít → makes; stressed là tính từ.' },
];

export const SELF_CHECK: Record<TaskKind, { criterion: string; items: string[] }[]> = {
  vstep_task1: [
    { criterion: 'Hoàn thành yêu cầu', items: ['Nêu mục đích ngay đầu thư', 'Trả lời đủ 3 ý của đề', 'Giọng văn đúng người nhận (formal / semi / informal)', 'Khoảng 120 từ'] },
    { criterion: 'Bố cục', items: ['Có lời chào và kết thư đúng chuẩn', 'Mỗi ý một đoạn ngắn rõ ràng', 'Từ nối đơn giản (Also, Because, So)'] },
    { criterion: 'Từ vựng', items: ['Từ vựng đúng chủ đề (xem collocation gợi ý)', 'Không viết tắt trong thư formal (I am, do not)', 'Kiểm tra chính tả'] },
    { criterion: 'Ngữ pháp', items: ['Thì đúng (quá khứ khi kể chuyện đã xảy ra)', 'Câu lịch sự: Could you…? I would like to…', 'Chủ–vị, số ít/số nhiều, dấu câu đúng'] },
  ],
  vstep_task2: [
    { criterion: 'Hoàn thành yêu cầu', items: ['Trả lời đúng và đủ các phần của câu hỏi', 'Quan điểm rõ ràng, nhất quán', 'Mỗi ý có lý do + ví dụ', 'Khoảng 250 từ'] },
    { criterion: 'Bố cục', items: ['4 đoạn: mở – thân 1 – thân 2 – kết', 'Mỗi thân bài có câu chủ đề', 'Từ nối đa dạng nhưng không lạm dụng'] },
    { criterion: 'Từ vựng', items: ['Dùng từ đúng chủ đề (xem collocation gợi ý)', 'Không lặp một từ quá nhiều lần', 'Kiểm tra chính tả'] },
    { criterion: 'Ngữ pháp', items: ['Có câu phức đơn giản (because, although, if, which)', 'Chủ–vị, số ít/số nhiều, mạo từ đúng', 'Ít lỗi làm người đọc khó hiểu'] },
  ],
};

export function buildAiPrompt(opts: { task: TaskKind; prompt: string; essay: string; target: number; wordCount: number }): string {
  const info = TASK_INFO[opts.task];
  return `Bạn là giám khảo chấm Writing kỳ thi VSTEP.3-5 (Việt Nam, bậc 3–5 / B1–C1). Hãy chấm bài ${info.label} (khoảng ${info.words} từ, ${info.weight}) dưới đây cho một người Việt đang ôn thi, mục tiêu luyện tập ${opts.target}/10.

YÊU CẦU:
1. Cho điểm ƯỚC LƯỢNG theo thang 0–10 (bước 0.5) cho từng tiêu chí: Hoàn thành yêu cầu đề (task fulfilment), Bố cục (organisation), Từ vựng (vocabulary), Ngữ pháp (grammar), và điểm chung của bài. Ghi rõ đây chỉ là ước lượng, không phải điểm chính thức.
2. Nói bài đạt mức nào theo khung bậc VSTEP (dưới B1 / B1 / B2 / C1) nhưng nhắc rằng một bài viết không đủ để kết luận bậc.
3. Liệt kê tối đa 10 câu sai: trích nguyên câu → câu sửa đúng → giải thích ngắn bằng tiếng Việt.
4. Chỉ ra phần nào của đề chưa được trả lời đủ và có đúng giọng văn/người nhận không.
5. Nêu 3 lỗi quan trọng nhất cần sửa để tăng điểm.
6. Viết lại MỘT đoạn ở mức B1 rõ ràng (không dùng từ quá khó); không viết lại cả bài.
7. Tạo 5 câu bài tập ngắn dựa trên chính lỗi của tôi (có đáp án ở cuối).
Giải thích bằng tiếng Việt đơn giản; ví dụ bằng tiếng Anh. Không bịa nội dung đề.

ĐỀ BÀI:
${opts.prompt}

BÀI LÀM (${opts.wordCount} từ):
${opts.essay}`;
}

/** Prompt for the two-task mock: asks for per-task estimates and the 1/3 + 2/3 weighting. */
export function buildAiPromptBoth(a: { prompt: string; essay: string; wordCount: number }, b: { prompt: string; essay: string; wordCount: number }, target: number): string {
  return `${buildAiPrompt({ task: 'vstep_task1', ...a, target })}\n\n==========\n\n${buildAiPrompt({ task: 'vstep_task2', ...b, target })}\n\n==========\nSau khi chấm hai bài, cho điểm Writing ước lượng (0–10, bước 0.5) bằng: Task 1 × 1/3 + Task 2 × 2/3, làm tròn đến 0.5. Ghi rõ đây là ước lượng.`;
}
