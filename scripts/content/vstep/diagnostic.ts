import type { Part1Src, ReadingTestSrc } from './types';
import type { WritingSrc } from './writing-types';

/** Short VSTEP diagnostic (not part of the mocks): 5 listening clips, 1 reading passage (6 questions), 1 email, Speaking Part 1 from set vs_01. */
export const DX_LISTENING: { id: string; title: string; p1: Part1Src } = {
  id: 'vl_dx',
  title: 'Kiểm tra đầu vào · Listening (5 đoạn ngắn)',
  p1: {
    speakers: [
      { id: 'ann', name: 'Announcer', role: 'female_1', accent: 'uk' },
      { id: 'jim', name: 'Jim', role: 'male_1', accent: 'us' },
      { id: 'amy', name: 'Amy', role: 'female_1', accent: 'us' },
      { id: 'rec', name: 'Receptionist', role: 'female_2', accent: 'uk' },
      { id: 'pas', name: 'Passer-by', role: 'male_2', accent: 'uk' },
      { id: 'tourist', name: 'Tourist', role: 'female_1', accent: 'uk' },
      { id: 'dan', name: 'Dan', role: 'male_1', accent: 'uk' },
      { id: 'eva', name: 'Eva', role: 'female_2', accent: 'uk' },
    ],
    clips: [
      {
        lines: [['ann', 'Attention, shoppers. The supermarket will close in fifteen minutes. Please bring your things to the checkout now. Customers with a loyalty card should show it at the till to get their points.']],
        q: { t: 'detail', q: 'What should customers do now?', o: ['Go to the cafe', 'Buy a loyalty card', 'Take their things to the checkout', 'Leave the shop immediately'], a: 'C', ev: 'Please bring your things to the checkout now',
          vi: 'Đáp án C. Thông báo yêu cầu khách “bring your things to the checkout now” (mang hàng đến quầy thanh toán ngay). Siêu thị đóng cửa sau 15 phút nên chưa phải rời đi ngay (D); thẻ khách hàng chỉ cần đưa ra nếu đã có (B).' },
      },
      {
        lines: [
          ['jim', 'Shall we meet at six before the film, Amy?'],
          ['amy', 'I finish work at half past six, so six is too early. Could we say seven?'],
          ['jim', 'Seven is fine. I will wait outside the cinema.'],
        ],
        q: { t: 'detail', q: 'What time will they meet?', o: ['6:00', '6:30', '7:00', '7:30'], a: 'C', ev: 'Seven is fine',
          vi: 'Đáp án C. Jim đề nghị 6 giờ, Amy từ chối vì tan làm lúc 6 rưỡi và đề nghị 7 giờ; Jim đồng ý: “Seven is fine”. 6:30 chỉ là giờ Amy tan làm, không phải giờ hẹn.',
          trap: 'Có ba mốc giờ; giờ cuối cùng được hai người chốt mới là đáp án.' },
      },
      {
        lines: [['rec', "This is a message for Mr Lee from Dr Smith's office. Your appointment on Tuesday at ten has changed. Please come on Wednesday at ten instead, and bring your insurance card."]],
        q: { t: 'detail', q: 'When is the appointment now?', o: ['Tuesday at ten', 'Wednesday at ten', 'Wednesday at two', 'Thursday at ten'], a: 'B', ev: 'Please come on Wednesday at ten instead',
          vi: 'Đáp án B. Lịch hẹn thứ Ba lúc 10 giờ đã thay đổi; bài nói rõ “come on Wednesday at ten instead” (thay vào đó đến vào thứ Tư lúc 10 giờ). Thứ Ba là lịch cũ.',
          trap: 'Từ “instead” báo hiệu lịch mới thay cho lịch cũ.' },
      },
      {
        lines: [
          ['tourist', "Excuse me, where's the post office?"],
          ['pas', "Go straight on, then turn left at the bank. It's next to the bakery."],
          ['tourist', 'Thank you very much.'],
        ],
        q: { t: 'detail', q: 'Where is the post office?', o: ['Opposite the bank', 'Next to the bakery', 'Behind the station', 'On the corner of the park'], a: 'B', ev: "It's next to the bakery",
          vi: 'Đáp án B. Người qua đường chỉ: đi thẳng, rẽ trái ở ngân hàng, bưu điện “next to the bakery” (cạnh tiệm bánh). Ngân hàng chỉ là mốc để rẽ trái, không phải vị trí bưu điện.' },
      },
      {
        lines: [
          ['eva', 'How was the film, Dan?'],
          ['dan', 'The music was fantastic, but I thought the story was boring and far too long.'],
        ],
        q: { t: 'attitude', q: 'What does Dan think about the film?', o: ['He liked everything.', 'He liked the music but not the story.', 'He liked the story but not the music.', 'He did not see the film.'], a: 'B', ev: 'The music was fantastic, but I thought the story was boring',
          vi: 'Đáp án B. Dan khen nhạc (“fantastic”) nhưng nói cốt truyện “boring and far too long” — vậy anh thích nhạc, không thích cốt truyện. Từ “but” cho thấy quan điểm có hai vế.',
          trap: 'Chú ý từ “but”: ý sau “but” thường là ý chính của người nói.' },
      },
    ],
  },
};

export const DX_READING: ReadingTestSrc = {
  id: 'vr_dx',
  title: 'Kiểm tra đầu vào · Reading (1 bài, 6 câu)',
  passages: [
    {
      id: 'vr_dx_p1', title: 'A Day Without Phones', topic: 'School',
      paras: [
        'Last month, a secondary school in the town of Millbrook asked its students to try something unusual: a whole day without mobile phones. Phones were collected in the morning and returned at four o\'clock.',
        "At first, many students were not happy. 'I felt lost,' said Mai, fifteen. 'I kept putting my hand in my pocket to check messages.' Some students also said they were worried that their parents could not contact them.",
        'By lunchtime, however, the school was very different. The canteen was noisy with conversation instead of silence, and groups of students played cards and football in the yard. In the afternoon lessons, teachers noticed that students listened more carefully and asked more questions.',
        "The headteacher, Mr Collins, said that the day was a success but that he would not ban phones completely. 'Phones are useful for learning,' he explained, 'but we want students to remember how to enjoy time together.' The school now plans to hold a phone-free day once every month.",
      ],
      qs: [
        { t: 'main_idea', p: 1, q: 'What is the passage mainly about?', o: ['A school trying a day without phones', 'A new school building', 'A football match between schools', 'A student who lost her phone'], a: 'A', ev: 'asked its students to try something unusual: a whole day without mobile phones',
          vi: 'Đáp án A. Đoạn 1 nói trường yêu cầu học sinh thử một ngày không dùng điện thoại và cả bài kể lại diễn biến, kết quả của ngày đó. Các phương án còn lại không xuất hiện trong bài.' },
        { t: 'detail', p: 1, q: 'When were the phones returned to the students?', o: ['At lunchtime', 'At four o\'clock', 'The next morning', 'After the last lesson on Friday'], a: 'B', ev: "returned at four o'clock",
          vi: 'Đáp án B. Câu cuối đoạn 1: điện thoại được thu vào buổi sáng và trả lại lúc 4 giờ chiều (“returned at four o’clock”). Bài không nhắc đến giờ ăn trưa hay hôm sau.' },
        { t: 'detail', p: 2, q: 'Why were some students worried at first?', o: ['They could not play cards.', 'Their parents might not be able to contact them.', 'They had forgotten their homework.', 'They did not like the teachers.'], a: 'B', ev: 'they were worried that their parents could not contact them',
          vi: 'Đáp án B. Đoạn 2 nói một số học sinh lo vì cha mẹ không thể liên lạc với mình. Chơi bài (A) là việc học sinh làm sau đó, không phải lý do lo lắng.' },
        { t: 'vocab_context', p: 3, q: "The word 'noisy' in paragraph 3 is closest in meaning to", o: ['full of sound', 'very cold', 'dark and empty', 'clean'], a: 'A', ev: 'The canteen was noisy with conversation instead of silence',
          vi: 'Đáp án A. “Noisy with conversation instead of silence” (ồn ào vì nói chuyện thay vì im lặng) nghĩa là có nhiều âm thanh. “Silence” ở cuối câu là từ trái nghĩa giúp đoán nghĩa.' },
        { t: 'inference', p: 3, q: 'What can be inferred about the afternoon lessons?', o: ['They were cancelled.', 'Students were more attentive than usual.', 'Students were bored.', 'Teachers were absent.'], a: 'B', ev: 'students listened more carefully and asked more questions',
          vi: 'Đáp án B. Giáo viên nhận thấy học sinh “listened more carefully and asked more questions” (nghe kỹ hơn và hỏi nhiều hơn) → suy ra các em chú ý hơn bình thường. Bài không nói lớp bị hủy hay học sinh chán.' },
        { t: 'attitude', p: 4, q: "What is Mr Collins's attitude to phones?", o: ['He wants to ban them completely.', 'He thinks they are useful but should be used wisely.', 'He believes they are dangerous.', 'He does not care about them.'], a: 'B', ev: 'Phones are useful for learning',
          vi: 'Đáp án B. Ông nói điện thoại “useful for learning” nhưng muốn học sinh nhớ cách tận hưởng thời gian bên nhau, và sẽ không cấm hoàn toàn. Vì vậy thái độ cân bằng: hữu ích nhưng cần dùng hợp lý.' },
      ],
    },
  ],
};

export const DX_WRITING: WritingSrc = {
  id: 'vw_dx_t1', task: 1, genre: 'informal', topic: 'Friends', difficulty: 1,
  prompt: 'Your English-speaking friend Chris has asked what you are going to do at the weekend. Write an email to Chris. In your email:\nWrite about 120 words. You do not need to include your address.',
  bullets: ['say what you are going to do', 'explain why you chose this plan', 'invite Chris to join you'],
  vi: {
    recipient: 'Bạn (Chris) → thân mật.', purpose: 'Kể kế hoạch cuối tuần và mời bạn tham gia.',
    analysis: ['Thư thân mật: câu ngắn, tự nhiên, dùng I’m going to…', 'Đủ 3 ý: kế hoạch, lý do, lời mời.'],
    outline: ['Hi Chris,', 'Mở đầu: phản hồi câu hỏi của Chris.', 'Thân bài: kế hoạch + lý do.', 'Lời mời + kết thư.'],
    ideas: ['Đi leo núi/đi biển với gia đình', 'Lý do: thời tiết đẹp, lâu rồi chưa đi', 'Mời Chris đi cùng và hẹn giờ'],
    phrases: ['I am going to …', 'I chose this because …', 'Would you like to come with me?', 'Let me know.'],
  },
  collocations: ['at the weekend', 'go hiking', 'good weather', 'join us'],
  sample: "Hi Chris,\n\nThanks for your email. At the weekend I am going to visit the beach with my family. We are going to leave early on Saturday morning, and we will come back in the evening.\n\nI chose this plan because the weather will be sunny, and we have not been to the beach for a long time. I want to swim, play volleyball and eat fresh seafood.\n\nWould you like to come with us? There is a free seat in the car, and my parents would love to meet you. Please let me know by Friday, and I will tell you the exact time.\n\nBest wishes,\nAn",
};
