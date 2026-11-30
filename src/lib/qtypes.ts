/** Vietnamese labels and short strategy tips (original content) for every question type in the bank. */
export const QTYPE: Record<string, { vi: string; tip: string }> = {
  true_false_not_given: { vi: 'TRUE / FALSE / NOT GIVEN', tip: 'TRUE: bài nói đúng như vậy. FALSE: bài nói ngược lại. NOT GIVEN: bài không nhắc tới. Gạch chân từ chỉ số lượng/thời gian (most, always, only, before…) — đó thường là chỗ quyết định.' },
  yes_no_not_given: { vi: 'YES / NO / NOT GIVEN', tip: 'Giống TRUE/FALSE nhưng hỏi về quan điểm của tác giả. Tìm động từ thể hiện ý kiến: argue, believe, suggest, is wrong to…' },
  multiple_choice: { vi: 'Trắc nghiệm', tip: 'Đọc câu hỏi trước, loại phương án chứa từ giống hệt bài nhưng sai ý. Đáp án đúng thường được diễn đạt lại (paraphrase).' },
  matching_headings: { vi: 'Nối tiêu đề đoạn', tip: 'Đọc câu đầu và câu cuối của đoạn để tìm ý chính. Đừng chọn tiêu đề chỉ vì trùng một từ.' },
  matching_information: { vi: 'Nối thông tin với đoạn', tip: 'Thông tin cần tìm thường là chi tiết nhỏ (một con số, một ví dụ). Một đoạn có thể dùng nhiều lần nếu đề cho phép.' },
  matching_features: { vi: 'Nối đặc điểm (người/đối tượng)', tip: 'Gạch chân tên riêng trong bài trước, rồi đọc kỹ câu quanh mỗi tên.' },
  matching_sentence_endings: { vi: 'Nối vế câu', tip: 'Ghép phải đúng cả ngữ pháp lẫn ý nghĩa. Loại các vế cuối không khớp ngữ pháp trước.' },
  summary_completion_bank: { vi: 'Hoàn thành tóm tắt (chọn từ cho sẵn)', tip: 'Đoán loại từ cần điền (danh từ, tính từ…) rồi mới chọn. Từ trong khung thường là từ đồng nghĩa với từ trong bài.' },
  summary_completion: { vi: 'Hoàn thành tóm tắt', tip: 'Chép đúng từ trong bài, không đổi dạng từ. Kiểm tra giới hạn số từ.' },
  sentence_completion: { vi: 'Hoàn thành câu', tip: 'Đáp án phải làm câu đúng ngữ pháp. Chép nguyên văn từ trong bài/bài nghe, kiểm tra số ít/số nhiều.' },
  short_answer: { vi: 'Trả lời ngắn', tip: 'Tuân thủ giới hạn số từ. Không cần viết thành câu.' },
  note_completion: { vi: 'Hoàn thành ghi chú', tip: 'Đoán trước loại thông tin (số, tên, địa điểm). Nghe/đọc theo thứ tự câu hỏi.' },
  table_completion: { vi: 'Hoàn thành bảng', tip: 'Dùng tiêu đề cột/hàng để đoán loại thông tin. Đáp án thường đi theo thứ tự trong bài.' },
  flow_chart_completion: { vi: 'Hoàn thành sơ đồ quy trình', tip: 'Các bước đi theo thứ tự thời gian. Tìm từ nối chỉ trình tự: first, then, after that, finally.' },
  diagram_labelling: { vi: 'Ghi nhãn sơ đồ', tip: 'Tìm đoạn mô tả vị trí/bộ phận. Từ chỉ vị trí (above, below, next to) giúp xác định nhãn.' },
  form_completion: { vi: 'Điền form', tip: 'Thường là tên, số điện thoại, địa chỉ, ngày tháng. Nghe kỹ phần đánh vần và các con số bị sửa lại.' },
  matching: { vi: 'Nối (Listening)', tip: 'Đọc trước các lựa chọn. Người nói thường nhắc nhiều lựa chọn — chỉ một cái là đáp án.' },
  map_labelling: { vi: 'Ghi nhãn bản đồ', tip: 'Xác định điểm bắt đầu và hướng đi. Chú ý từ chỉ hướng: on your left, opposite, at the end of…' },
  'sentence-completion': { vi: 'Hoàn thành câu', tip: 'Chép đúng chính tả từ nghe được.' },
  'multiple-choice': { vi: 'Trắc nghiệm', tip: 'Đọc trước câu hỏi; cẩn thận các phương án được nhắc rồi bị phủ nhận.' },
  vocab_meaning: { vi: 'Nghĩa của từ', tip: 'Học từ trong cụm (collocation), không học từ đơn lẻ.' },
  vocab_reverse: { vi: 'Chọn từ tiếng Anh', tip: 'Đọc to từ và ví dụ để nhớ cách dùng.' },
  grammar_choice: { vi: 'Ngữ pháp: chọn đáp án', tip: 'Đọc cả câu trước khi chọn.' },
  grammar_gap: { vi: 'Ngữ pháp: điền từ', tip: 'Xác định thì và chủ ngữ trước.' },
  grammar_judge: { vi: 'Ngữ pháp: câu đúng hay sai', tip: 'Kiểm tra chủ ngữ, động từ, số ít/số nhiều, mạo từ.' },
};

export const qtypeVi = (t: string) => QTYPE[t]?.vi ?? t.replace(/[_-]/g, ' ');
export const qtypeTip = (t: string) => QTYPE[t]?.tip;
