/**
 * Original Vietnamese summaries (written for this project, CC0-1.0) for the BandReady
 * grammar points (CC0-1.0) selected for a band 4.0–6.0 sprint. Only these points are imported.
 */
export const GRAMMAR_VI: Record<string, { title: string; rule: string }> = {
  gr_clause_svo: {
    title: 'Cấu trúc câu cơ bản: Chủ ngữ + Động từ + Tân ngữ',
    rule: 'Câu tiếng Anh luôn cần chủ ngữ và một động từ chính. Thứ tự gần như cố định: ai/cái gì → làm gì → tác động lên cái gì. Câu thiếu động từ (“A long queue every morning.”) là câu sai.',
  },
  gr_capital_fullstop: {
    title: 'Viết hoa và dấu chấm câu',
    rule: 'Mỗi câu bắt đầu bằng chữ hoa và kết thúc bằng dấu chấm. Hai ý hoàn chỉnh không được nối bằng dấu phẩy — tách thành hai câu hoặc dùng and/but/so.',
  },
  gr_noun_plural: {
    title: 'Danh từ số ít và số nhiều',
    rule: 'Danh từ đếm được số nhiều phải thêm -s/-es (two books, many cities). Sau many, several, a few, both, số đếm > 1 → luôn số nhiều. Lỗi quên -s rất hay gặp ở người Việt vì tiếng Việt không biến đổi danh từ.',
  },
  gr_countability: {
    title: 'Danh từ đếm được và không đếm được',
    rule: 'Danh từ không đếm được (information, advice, equipment, money) không có số nhiều và không dùng a/an. Dùng much/a little với không đếm được; many/a few với đếm được.',
  },
  gr_article_a_an: {
    title: 'Mạo từ a / an',
    rule: 'Dùng a/an với danh từ đếm được số ít khi nhắc lần đầu hoặc nói về một cái bất kỳ. “an” đứng trước âm nguyên âm (an hour, an umbrella), “a” trước âm phụ âm (a university).',
  },
  gr_article_the: {
    title: 'Mạo từ the',
    rule: 'Dùng the khi người đọc đã biết đó là cái nào: đã nhắc trước đó, chỉ có một, hoặc được xác định bằng cụm phía sau (the price of houses in Hanoi).',
  },
  gr_article_zero: {
    title: 'Không dùng mạo từ',
    rule: 'Khi nói chung về cả một loại, dùng danh từ số nhiều hoặc không đếm được mà không có the: Children need sleep. Pollution is a problem. Không viết “The pollution is a problem” khi nói chung.',
  },
  gr_present_simple: {
    title: 'Thì hiện tại đơn',
    rule: 'Dùng cho thói quen, sự thật, lịch trình: I usually walk to work. Câu hỏi/phủ định dùng do/does + động từ nguyên mẫu.',
  },
  gr_third_person_s: {
    title: 'Thêm -s cho ngôi thứ ba số ít',
    rule: 'Chủ ngữ là he/she/it hoặc một danh từ số ít → động từ hiện tại đơn thêm -s/-es: She works, The city has… Sau does/doesn’t thì động từ không thêm -s.',
  },
  gr_present_continuous: {
    title: 'Thì hiện tại tiếp diễn',
    rule: 'am/is/are + V-ing cho việc đang diễn ra lúc nói hoặc tạm thời quanh thời điểm hiện tại: I’m studying for IELTS this week.',
  },
  gr_pres_simple_vs_cont: {
    title: 'Hiện tại đơn hay hiện tại tiếp diễn?',
    rule: 'Thói quen/sự thật lâu dài → hiện tại đơn. Việc đang xảy ra/tạm thời → tiếp diễn. Động từ trạng thái (know, like, believe, own) thường không dùng tiếp diễn.',
  },
  gr_past_simple_regular: {
    title: 'Quá khứ đơn (động từ có quy tắc)',
    rule: 'Hành động đã kết thúc trong quá khứ → thêm -ed: visited, studied. Bắt buộc dùng khi có mốc quá khứ: yesterday, last year, in 2019.',
  },
  gr_past_simple_irregular: {
    title: 'Quá khứ đơn (động từ bất quy tắc)',
    rule: 'Nhiều động từ thông dụng có dạng quá khứ riêng: go → went, take → took, buy → bought. Câu hỏi/phủ định dùng did + động từ nguyên mẫu (did you go, didn’t buy).',
  },
  gr_present_perfect: {
    title: 'Thì hiện tại hoàn thành',
    rule: 'have/has + V3 cho việc trong quá khứ còn liên quan đến hiện tại, hoặc kéo dài đến bây giờ: I have lived here since 2020. Không dùng với mốc thời gian đã kết thúc (yesterday, last week).',
  },
  gr_pp_vs_past_simple: {
    title: 'Hiện tại hoàn thành hay quá khứ đơn?',
    rule: 'Khoảng thời gian đã đóng lại (last year, when I was a child) → quá khứ đơn. Khoảng thời gian còn mở đến hiện tại (so far, recently, since…) → hiện tại hoàn thành.',
  },
  gr_future_will: {
    title: 'Tương lai với will',
    rule: 'will + động từ nguyên mẫu cho dự đoán và quyết định ngay lúc nói: I think prices will rise. Không thêm “to” sau will.',
  },
  gr_sv_agreement_core: {
    title: 'Hòa hợp chủ ngữ – động từ',
    rule: 'Động từ phải khớp số với chủ ngữ chính, không phải với danh từ gần nhất: The number of cars is rising. People are… Every/each + danh từ số ít → động từ số ít.',
  },
  gr_prepositions_core: {
    title: 'Giới từ in / on / at (thời gian và nơi chốn)',
    rule: 'at + giờ/điểm cụ thể (at 7 a.m., at the station); on + ngày (on Monday, on 6 December); in + tháng/năm/khoảng lớn (in December, in 2026, in Hanoi).',
  },
  gr_comparatives: {
    title: 'So sánh hơn',
    rule: 'Tính từ ngắn + -er + than (cheaper than); tính từ dài: more + adj + than (more expensive than). Không dùng cả hai (“more cheaper” là sai).',
  },
  gr_coordination: {
    title: 'Nối câu bằng and, but, or, so',
    rule: 'Dùng and (thêm ý), but (đối lập), or (lựa chọn), so (kết quả) để nối hai ý hoàn chỉnh. Trước so/but thường có dấu phẩy khi hai vế dài.',
  },
  gr_sub_reason_result: {
    title: 'Từ nối chỉ lý do và kết quả',
    rule: 'because/since + mệnh đề (because it is cheap); because of + danh từ (because of the cost); so/therefore cho kết quả. Không dùng “because” và “so” trong cùng một câu.',
  },
  gr_despite_although: {
    title: 'Although và despite',
    rule: 'although + mệnh đề có chủ ngữ và động từ (although it was expensive); despite + danh từ/V-ing (despite the cost, despite being expensive). Không dùng “although” với “but” trong cùng câu.',
  },
  gr_comma_splice: {
    title: 'Lỗi nối hai câu bằng dấu phẩy',
    rule: 'Hai mệnh đề độc lập không được nối chỉ bằng dấu phẩy. Sửa bằng dấu chấm, hoặc thêm and/but/so, hoặc dùng because/although.',
  },
  gr_passive_concept: {
    title: 'Câu bị động',
    rule: 'be + V3 khi muốn nhấn mạnh việc được làm hơn là người làm: The bridge was built in 1990. Rất hữu ích cho Writing Task 1 dạng quy trình.',
  },
  gr_change_language: {
    title: 'Ngôn ngữ mô tả xu hướng (Writing Task 1)',
    rule: 'Dùng rise/increase/fall/decrease + by (mức thay đổi) / to (mức cuối) / from…to: Sales rose by 10% to 50 million. Danh từ: a rise of 10%, a fall in sales.',
  },
};
