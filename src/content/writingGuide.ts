/** Original guidance (CC0) for band 5.0–6.0 writers. Kept short on purpose. */
export type TaskKind = 'ac_task1' | 'gt_task1' | 'task2';

export const TASK_INFO: Record<TaskKind, { label: string; minutes: number; minWords: number }> = {
  ac_task1: { label: 'Academic Task 1', minutes: 20, minWords: 150 },
  gt_task1: { label: 'General Training Task 1 (viết thư)', minutes: 20, minWords: 150 },
  task2: { label: 'Task 2 (essay)', minutes: 40, minWords: 250 },
};

export const ANALYSE: Record<TaskKind, string[]> = {
  ac_task1: [
    'Đọc tiêu đề và đơn vị (%, triệu, tấn…). Sai đơn vị là lỗi nặng.',
    'Có mốc thời gian không? Có → mô tả xu hướng (rise, fall). Không có → so sánh (higher, the largest).',
    'Tìm 2 đặc điểm nổi bật nhất cho đoạn Overview: cái lớn nhất/nhỏ nhất, xu hướng chung.',
    'Chia số liệu thành 2 nhóm để viết 2 đoạn thân bài. Không liệt kê từng số một.',
  ],
  gt_task1: [
    'Xác định người nhận → giọng văn: trang trọng (formal), bán trang trọng, hay thân mật (informal).',
    'Gạch chân 3 gạch đầu dòng — mỗi ý là một đoạn thân bài. Thiếu một ý là mất điểm Task Achievement.',
    'Mục đích của thư là gì? Nói rõ ngay ở câu đầu tiên.',
    'Chọn câu mở/kết phù hợp: Dear Sir or Madam … Yours faithfully / Dear Mr Lee … Yours sincerely / Hi Tom … Best wishes.',
  ],
  task2: [
    'Gạch chân chủ đề và CÂU HỎI: agree/disagree? discuss both views? advantages/disadvantages? causes/solutions?',
    'Trả lời đúng tất cả các phần của câu hỏi — đề hai phần thì phải có hai phần.',
    'Viết rõ quan điểm của bạn ở mở bài và giữ nguyên đến kết bài.',
    'Mỗi đoạn thân bài: 1 ý chính + giải thích + 1 ví dụ cụ thể. Hai ý phát triển tốt hơn bốn ý sơ sài.',
  ],
};

export const STRUCTURE: Record<TaskKind, { part: string; how: string }[]> = {
  ac_task1: [
    { part: 'Mở bài (1 câu)', how: 'Viết lại đề bằng từ khác: The chart shows → The bar chart compares/illustrates…' },
    { part: 'Overview (2 câu)', how: 'Overall, … (đặc điểm nổi bật nhất). Không đưa số liệu vào đoạn này.' },
    { part: 'Thân bài 1 (3–4 câu)', how: 'Nhóm số liệu thứ nhất, có số liệu cụ thể và so sánh.' },
    { part: 'Thân bài 2 (3–4 câu)', how: 'Nhóm số liệu còn lại. Không cần kết bài.' },
  ],
  gt_task1: [
    { part: 'Lời chào', how: 'Dear … / Hi …' },
    { part: 'Mở đầu (1–2 câu)', how: 'Lý do viết thư: I am writing to … / I’m writing to tell you …' },
    { part: '3 đoạn thân bài', how: 'Mỗi gạch đầu dòng một đoạn, 2–3 câu, có chi tiết cụ thể (ngày, số, tên).' },
    { part: 'Kết thư', how: 'I look forward to hearing from you. / Yours faithfully, + tên' },
  ],
  task2: [
    { part: 'Mở bài (2 câu)', how: 'Câu 1: viết lại chủ đề. Câu 2: quan điểm / nội dung bài sẽ bàn.' },
    { part: 'Thân bài 1 (4–5 câu)', how: 'Câu chủ đề → giải thích → ví dụ → câu chốt.' },
    { part: 'Thân bài 2 (4–5 câu)', how: 'Ý thứ hai hoặc phía còn lại của câu hỏi, cùng cấu trúc.' },
    { part: 'Kết bài (1–2 câu)', how: 'In conclusion, … nhắc lại quan điểm, không thêm ý mới.' },
  ],
};

export const LINKERS: { use: string; words: string }[] = [
  { use: 'Thêm ý', words: 'In addition, … / Moreover, … / Also, …' },
  { use: 'Đối lập', words: 'However, … / Although …, … / On the other hand, …' },
  { use: 'Nguyên nhân', words: 'because + mệnh đề / because of + danh từ / This is because …' },
  { use: 'Kết quả', words: 'As a result, … / Therefore, … / so + mệnh đề' },
  { use: 'Ví dụ', words: 'For example, … / such as + danh từ' },
  { use: 'Kết luận', words: 'In conclusion, … / Overall, … (Task 1)' },
  { use: 'Xu hướng (Task 1)', words: 'rise / increase / grow — fall / decrease / decline — remain stable — reach a peak of' },
];

export const COMMON_ERRORS: { wrong: string; right: string; why: string }[] = [
  { wrong: 'Nowadays, people is using cars more.', right: 'Nowadays, people are using cars more.', why: '“people” là số nhiều → are.' },
  { wrong: 'The number of student increased.', right: 'The number of students increased.', why: 'Sau “the number of” cần danh từ số nhiều.' },
  { wrong: 'It has many advantages, it is cheap.', right: 'It has many advantages. For example, it is cheap.', why: 'Không nối hai câu hoàn chỉnh bằng dấu phẩy.' },
  { wrong: 'Although it is cheap, but it is slow.', right: 'Although it is cheap, it is slow.', why: 'Không dùng although và but cùng lúc.' },
  { wrong: 'In 2010, the sales increase to 50%.', right: 'In 2010, sales increased to 50%.', why: 'Mốc quá khứ → quá khứ đơn; không cần “the” khi nói chung.' },
  { wrong: 'Children should be taught about the environment protection.', right: 'Children should be taught about environmental protection.', why: 'Dùng tính từ “environmental”, bỏ “the” khi nói chung.' },
  { wrong: 'This problem make people stress.', right: 'This problem makes people stressed.', why: 'Chủ ngữ số ít → makes; stressed là tính từ.' },
  { wrong: 'I agree with this opinion because of it is useful.', right: 'I agree with this opinion because it is useful.', why: 'because + mệnh đề; because of + danh từ.' },
];

export const SELF_CHECK: Record<TaskKind, { criterion: string; items: string[] }[]> = {
  ac_task1: [
    { criterion: 'Task Achievement', items: ['Có đoạn Overview nêu đặc điểm chính', 'Có số liệu cụ thể để chứng minh', 'Không bịa thông tin hoặc ý kiến cá nhân', 'Đủ 150 từ'] },
    { criterion: 'Coherence & Cohesion', items: ['Chia đoạn rõ ràng (mở, overview, 2 thân bài)', 'Gom nhóm số liệu, không liệt kê', 'Dùng từ nối tự nhiên, không lặp lại một từ nối'] },
    { criterion: 'Lexical Resource', items: ['Dùng đúng đơn vị của biểu đồ', 'Có ít nhất 3 cách diễn đạt xu hướng/so sánh khác nhau', 'Kiểm tra chính tả'] },
    { criterion: 'Grammar', items: ['Thì đúng với mốc thời gian', 'Số ít/số nhiều và chủ–vị đúng', 'Có cả câu đơn và câu ghép (while, whereas, which)'] },
  ],
  gt_task1: [
    { criterion: 'Task Achievement', items: ['Nêu rõ mục đích thư ở đầu', 'Trả lời đủ 3 gạch đầu dòng', 'Giọng văn phù hợp người nhận', 'Đủ 150 từ'] },
    { criterion: 'Coherence & Cohesion', items: ['Mỗi gạch đầu dòng một đoạn', 'Câu mở và câu kết đúng chuẩn thư', 'Từ nối hợp lý'] },
    { criterion: 'Lexical Resource', items: ['Từ vựng đúng mức trang trọng', 'Không dùng từ viết tắt trong thư trang trọng', 'Kiểm tra chính tả'] },
    { criterion: 'Grammar', items: ['Câu yêu cầu lịch sự (Could you…? I would appreciate it if…)', 'Thì đúng', 'Dấu câu và viết hoa đúng'] },
  ],
  task2: [
    { criterion: 'Task Response', items: ['Trả lời đúng và đủ các phần của câu hỏi', 'Quan điểm rõ ràng, nhất quán', 'Mỗi ý có giải thích và ví dụ', 'Đủ 250 từ'] },
    { criterion: 'Coherence & Cohesion', items: ['4 đoạn rõ ràng', 'Mỗi thân bài có câu chủ đề', 'Từ nối đa dạng, không lạm dụng'] },
    { criterion: 'Lexical Resource', items: ['Dùng từ vựng đúng chủ đề (xem collocation gợi ý)', 'Không lặp lại một từ quá nhiều lần', 'Kiểm tra chính tả'] },
    { criterion: 'Grammar', items: ['Có câu phức (because, although, which, if)', 'Chủ–vị, số ít/số nhiều, mạo từ đúng', 'Ít lỗi làm người đọc khó hiểu'] },
  ],
};

export function buildAiPrompt(opts: { task: TaskKind; prompt: string; essay: string; target: number; wordCount: number; chartNote?: string }): string {
  const crit = opts.task === 'task2' ? 'Task Response' : 'Task Achievement';
  return `Bạn là giám khảo IELTS Writing có kinh nghiệm. Hãy chấm bài viết ${TASK_INFO[opts.task].label} dưới đây cho một người Việt Nam đang ôn thi, mục tiêu band ${opts.target}.

YÊU CẦU:
1. Cho band ƯỚC LƯỢNG cho từng tiêu chí: ${crit}, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy, và band tổng của bài (ghi rõ đây là ước lượng, không phải điểm chính thức).
2. Liệt kê tối đa 10 câu sai: trích nguyên câu → câu sửa đúng → giải thích ngắn bằng tiếng Việt.
3. Chỉ ra những phần của đề chưa được trả lời đủ.
4. Nêu 3 lỗi quan trọng nhất cần sửa để tăng band.
5. Viết lại một đoạn thân bài ở mức band 6.0 (không viết lại cả bài).
6. Tạo 5 câu bài tập ngắn dựa trên chính lỗi của tôi (có đáp án ở cuối).
Giải thích bằng tiếng Việt đơn giản; ví dụ bằng tiếng Anh. Không bịa nội dung đề.

ĐỀ BÀI:
${opts.prompt}
${opts.chartNote ? `\nDỮ LIỆU BIỂU ĐỒ:\n${opts.chartNote}\n` : ''}
BÀI LÀM (${opts.wordCount} từ):
${opts.essay}`;
}
