import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SpeakingSrc } from './writing-types';

/**
 * VSTEP Speaking sets (12 minutes: Part 1 social interaction, Part 2 solution discussion, Part 3 topic development).
 * Part 1 questions are re-used from the IELTS archive (public/data/speaking.json, CC0) when they fit a familiar topic; the
 * Vietnamese hints, all of Part 2 and all of Part 3 were written for VSTEP. Samples are B1-level references, not graded answers.
 */
const ARCHIVE = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../public/data/speaking.json'), 'utf8')) as { part1: { topic: string; items: { q: string }[] }[] }[];
function p1(topic: string, picks: [index: number, hintVi: string][]) {
  const found = ARCHIVE.flatMap((s) => s.part1).find((p) => p.topic === topic);
  if (!found) throw new Error(`speaking: Part 1 topic not in archive: ${topic}`);
  return { topic: topic.charAt(0).toUpperCase() + topic.slice(1), items: picks.map(([i, hintVi]) => ({ q: found.items[i]?.q ?? (() => { throw new Error(`speaking: no question ${i} in ${topic}`); })(), hintVi })) };
}

export const SPEAKING_SETS: SpeakingSrc[] = [
  {
    id: 'vs_01', title: 'Học tiếng Anh', topic: 'Education',
    part1: [
      p1('learning English', [[0, 'Nêu số năm/tháng đã học + học ở đâu.'], [1, 'Kể 1–2 tình huống: xem phim, nói chuyện với người nước ngoài, dùng mạng.'], [4, 'Chọn một kỹ năng (nói, nghe…) và giải thích vì sao.']]),
      p1('your free time', [[0, 'Trả lời + một lý do vì sao thích.'], [3, 'Có/không + một ví dụ cuối tuần gần đây.']]),
    ],
    part2: {
      situation: 'Your friend wants to improve their English. There are three options: joining an English club, studying with a private tutor, or using a language learning app. Which option is the best?',
      options: [
        { key: 'A', text: 'Joining an English club', prosVi: 'Được nói thật với nhiều người, miễn phí hoặc rẻ, vui hơn.', consVi: 'Phải đi đúng giờ; trình độ trong nhóm khác nhau.' },
        { key: 'B', text: 'Studying with a private tutor', prosVi: 'Giáo viên sửa lỗi riêng, lộ trình rõ.', consVi: 'Đắt, phụ thuộc lịch giáo viên.' },
        { key: 'C', text: 'Using a language learning app', prosVi: 'Rẻ, học bất cứ lúc nào.', consVi: 'Ít luyện nói thật, dễ bỏ giữa chừng.' },
      ],
      ideasVi: ['Mục tiêu của bạn là nói tự tin hơn → cần luyện nói với người thật.', 'Chọn A vì vừa rẻ vừa có nhiều bạn luyện tập cùng.', 'Gia sư (B) tốt nhưng đắt với sinh viên; app (C) thiếu giao tiếp thật.'],
      vocab: [{ en: 'practise speaking', vi: 'luyện nói' }, { en: 'confident', vi: 'tự tin' }, { en: 'affordable', vi: 'giá phải chăng' }, { en: 'get feedback', vi: 'nhận góp ý' }, { en: 'motivated', vi: 'có động lực' }, { en: 'make mistakes', vi: 'mắc lỗi' }],
      sample: {
        best: 'A',
        text: "In my opinion, the best option is joining an English club. First, my friend wants to improve, and in a club people speak English together, so my friend can practise real conversations. Second, it is cheap, and it is also fun because my friend can make new friends there.\n\nI think a private tutor is not as good because it is expensive for students, and the lessons are usually only one to one. A language app is not the best choice, because it does not give much speaking practice, and many people stop using it after a few weeks.\n\nSo, I believe an English club is the best solution. My friend will become more confident and motivated.",
        whyNotVi: 'Gia sư (B) hiệu quả nhưng đắt và ít bạn luyện cùng; app (C) tiện nhưng thiếu luyện nói và dễ bỏ giữa chừng.',
      },
    },
    part3: {
      topic: 'Learning English', prompt: 'Talk about why learning English is important today. You can use the ideas below or your own ideas.',
      ideas: [{ label: 'Work', points: ['better jobs', 'international companies'] }, { label: 'Travel', points: ['talk to people abroad', 'read signs and menus'] }, { label: 'Internet', points: ['most websites in English', 'films and music'] }, { label: 'Study', points: ['textbooks and research', 'study abroad'] }],
      followUps: ['Do you think children should learn English from primary school? Why?', 'Is it better to learn English in your country or abroad?', 'How can people practise English every day?'],
      sample: 'I think English is very important today. First, it helps people find better jobs, because many companies work with foreign customers. Also, English is useful for travelling. When you go abroad, you can ask for directions or order food. Finally, a lot of information on the internet is in English, so people who know it can learn more. That is why I believe everyone should learn English.',
    },
  },
  {
    id: 'vs_02', title: 'Sức khỏe và thể thao', topic: 'Health',
    part1: [
      p1('keeping healthy', [[0, 'Kể 2 thói quen: ăn uống, ngủ, tập thể dục.'], [2, 'Nêu số giờ + cảm giác của bạn.'], [3, 'Có/không + lý do (bận học, lười…).']]),
      p1('sport', [[0, 'Nêu tên môn thể thao và tần suất.'], [3, 'Chọn một + lý do.']]),
    ],
    part2: {
      situation: 'Your friend often feels tired and wants to become healthier. There are three options: joining a gym, jogging in the park every morning, or following exercise videos at home. Which option is the best?',
      options: [
        { key: 'A', text: 'Joining a gym', prosVi: 'Có máy móc, huấn luyện viên.', consVi: 'Tốn tiền hàng tháng, phải đi lại.' },
        { key: 'B', text: 'Jogging in the park every morning', prosVi: 'Miễn phí, không khí trong lành.', consVi: 'Phụ thuộc thời tiết, phải dậy sớm.' },
        { key: 'C', text: 'Following exercise videos at home', prosVi: 'Tiện, tập lúc nào cũng được.', consVi: 'Dễ lười, thiếu người nhắc nhở.' },
      ],
      ideasVi: ['Bạn mệt nên cần bắt đầu nhẹ nhàng và đều đặn → chạy bộ buổi sáng phù hợp.', 'Chạy bộ không tốn tiền, lại hít không khí trong lành.', 'Phòng gym đắt, video ở nhà dễ bỏ.'],
      vocab: [{ en: 'regular exercise', vi: 'tập thể dục đều đặn' }, { en: 'fresh air', vi: 'không khí trong lành' }, { en: 'free of charge', vi: 'miễn phí' }, { en: 'lose weight', vi: 'giảm cân' }, { en: 'give up', vi: 'bỏ cuộc' }, { en: 'energy', vi: 'năng lượng' }],
      sample: {
        best: 'B',
        text: "I think jogging in the park every morning is the best choice. First of all, it is free, so my friend does not need to spend money. Second, the air in the morning is fresh, and running outside can make people feel more awake and full of energy.\n\nA gym is a good place to exercise, but it is expensive, and my friend may stop going after a month. Exercise videos at home are also easy, but it is easy to be lazy at home because nobody is watching you.\n\nSo I believe jogging in the park is better. My friend can also ask someone to run together, which will make it more fun.",
        whyNotVi: 'Phòng gym (A) tốn phí và dễ bỏ; video tại nhà (C) dễ lười vì không ai nhắc, nhiều người bỏ sau vài ngày.',
      },
    },
    part3: {
      topic: 'A healthy lifestyle', prompt: 'Talk about what people can do to live a healthy life. You can use the ideas below or your own ideas.',
      ideas: [{ label: 'Food', points: ['eat more vegetables', 'less fast food and sugar'] }, { label: 'Exercise', points: ['walk every day', 'play a sport'] }, { label: 'Sleep', points: ['7–8 hours', 'go to bed early'] }, { label: 'Mind', points: ['reduce stress', 'spend time with friends'] }],
      followUps: ['Why do many young people not exercise enough?', 'Should schools teach students about healthy food?', 'Do you think people are healthier today than in the past?'],
      sample: 'To live a healthy life, I think people should do three things. First, they should eat good food, such as vegetables and fruit, and avoid too much fast food. Second, they should exercise at least three times a week, for example by walking or playing football. Finally, sleep is important. If you sleep well, you feel happy and you can study or work better.',
    },
  },
  {
    id: 'vs_03', title: 'Ăn uống và nấu ăn', topic: 'Food',
    part1: [
      p1('food and cooking', [[0, 'Kể 1–2 món thường ăn + ai nấu.'], [1, 'Tần suất + lý do (bận, thích nấu…).'], [3, 'Chọn bữa + lý do.']]),
      p1('shopping for food', [[0, 'Nói nơi mua + vì sao.'], [2, 'Tần suất + ví dụ.']]),
    ],
    part2: {
      situation: "It is your mother's birthday next week. You want to celebrate it. There are three options: taking her to a restaurant, cooking a big dinner at home, or ordering food and decorating the house. Which option is the best?",
      options: [
        { key: 'A', text: 'Taking her to a restaurant', prosVi: 'Không phải dọn dẹp, món ngon.', consVi: 'Đắt, ồn, ít riêng tư.' },
        { key: 'B', text: 'Cooking a big dinner at home', prosVi: 'Ấm cúng, tiết kiệm, món bà thích.', consVi: 'Mất thời gian chuẩn bị.' },
        { key: 'C', text: 'Ordering food and decorating the house', prosVi: 'Nhanh, đỡ nấu.', consVi: 'Ít ý nghĩa cá nhân hơn.' },
      ],
      ideasVi: ['Sinh nhật mẹ cần ấm áp và có ý nghĩa → tự nấu ở nhà.', 'Cả nhà cùng nấu là kỷ niệm đẹp, lại tiết kiệm.', 'Nhà hàng đắt và ồn; đặt đồ ăn thì thiếu sự chuẩn bị tình cảm.'],
      vocab: [{ en: 'special occasion', vi: 'dịp đặc biệt' }, { en: 'homemade', vi: 'tự làm ở nhà' }, { en: 'save money', vi: 'tiết kiệm tiền' }, { en: 'cosy atmosphere', vi: 'không khí ấm cúng' }, { en: 'prepare', vi: 'chuẩn bị' }, { en: 'memorable', vi: 'đáng nhớ' }],
      sample: {
        best: 'B',
        text: "I think cooking a big dinner at home is the best idea. First, it shows our love, because we spend time and effort for her. We can cook her favourite dishes, and the whole family can help.\n\nSecond, it is cheaper than a restaurant, so we can use the money to buy a nice present. A restaurant can be noisy and crowded, and we cannot talk comfortably. Ordering food is easy, but it feels less special, because we do not prepare anything ourselves.\n\nSo, I believe a dinner at home is the best choice for my mother's birthday.",
        whyNotVi: 'Nhà hàng (A) đắt và ồn, khó trò chuyện; đặt đồ ăn (C) nhanh nhưng thiếu sự chuẩn bị, không đặc biệt bằng tự nấu.',
      },
    },
    part3: {
      topic: 'Eating habits', prompt: 'Talk about how eating habits are changing. You can use the ideas below or your own ideas.',
      ideas: [{ label: 'Fast food', points: ['quick and cheap', 'bad for health'] }, { label: 'Home cooking', points: ['healthier', 'family time'] }, { label: 'Busy life', points: ['no time to cook', 'delivery apps'] }, { label: 'Health', points: ['obesity', 'balanced diet'] }],
      followUps: ['Why do many people eat out more than before?', 'Do you think fast food should be more expensive?', 'How can families eat together more often?'],
      sample: 'I think eating habits are changing because life is busier. Many people do not have time to cook, so they eat fast food or order food online. This is quick and cheap, but it is not good for health. In my opinion, people should cook at home more often. It is healthier, and the family can spend time together.',
    },
  },
  {
    id: 'vs_04', title: 'Du lịch và kỳ nghỉ', topic: 'Travel',
    part1: [
      p1('holidays', [[0, 'Kể nơi/cách đi chơi + với ai.'], [1, 'Chọn một + lý do.'], [2, 'Nêu người đi cùng + vì sao.']]),
      p1('travelling', [[0, 'Có/không + lý do (mệt, thích ngắm cảnh).'], [4, 'Nơi + thời gian + cảm nhận.']]),
    ],
    part2: {
      situation: 'Your class is going on a one-day trip next month. There are three options: going to a beach, visiting a historical city, or camping in the mountains. Which option is the best?',
      options: [
        { key: 'A', text: 'Going to a beach', prosVi: 'Thư giãn, vui chơi.', consVi: 'Đông, nắng nóng, dễ say nắng.' },
        { key: 'B', text: 'Visiting a historical city', prosVi: 'Vừa vui vừa học thêm lịch sử.', consVi: 'Đi bộ nhiều, vé tham quan.' },
        { key: 'C', text: 'Camping in the mountains', prosVi: 'Không khí mát, trải nghiệm mới.', consVi: 'Một ngày thì quá ngắn, cần nhiều đồ và an toàn.' },
      ],
      ideasVi: ['Chuyến đi một ngày nên gần, dễ tổ chức → thành phố lịch sử.', 'Lớp có thể học thêm kiến thức và chụp ảnh chung.', 'Biển nắng nóng/đông; cắm trại cần chuẩn bị nhiều và không an toàn bằng.'],
      vocab: [{ en: 'sightseeing', vi: 'tham quan' }, { en: 'historical sites', vi: 'di tích lịch sử' }, { en: 'learn about culture', vi: 'tìm hiểu văn hóa' }, { en: 'convenient', vi: 'thuận tiện' }, { en: 'safe', vi: 'an toàn' }, { en: 'crowded', vi: 'đông đúc' }],
      sample: {
        best: 'B',
        text: "I think visiting a historical city is the best choice for a class trip. First, it is educational. Students can see old buildings and museums and learn about history in a real place, which is better than reading a book. Second, it is easy to organise. A city usually has good roads, restaurants and toilets, so it is convenient for a big group.\n\nA beach is fun, but it can be very hot and crowded, and some students may get sunburnt. Camping in the mountains is exciting, but one day is too short, and it can be dangerous if the weather changes.\n\nTherefore, I believe a historical city is the best option.",
        whyNotVi: 'Biển (A) nóng và đông; cắm trại (C) khó cho một ngày, cần nhiều chuẩn bị và có rủi ro an toàn.',
      },
    },
    part3: {
      topic: 'Tourism', prompt: 'Talk about the effects of tourism on a place. You can use the ideas below or your own ideas.',
      ideas: [{ label: 'Money', points: ['more jobs', 'more business'] }, { label: 'Culture', points: ['meet people from other countries', 'keep traditions alive'] }, { label: 'Environment', points: ['rubbish', 'damage to nature'] }, { label: 'Daily life', points: ['crowded streets', 'higher prices'] }],
      followUps: ['Do you think tourism is good for local people?', 'How can tourists protect the places they visit?', 'Would you like to work in tourism? Why?'],
      sample: 'Tourism has both good and bad effects. It creates jobs for local people, for example in hotels and restaurants, and it brings money to the area. However, too many tourists can leave rubbish and make the streets crowded. I think tourists should respect the place and local people should protect nature.',
    },
  },
  {
    id: 'vs_05', title: 'Điện thoại và công nghệ', topic: 'Technology',
    part1: [
      p1('phones and messages', [[0, 'Ước chừng số lần/ngày + vì sao.'], [1, 'Chọn một + lý do.'], [3, 'Có/không + ví dụ.']]),
      p1('the technology you use', [[0, 'Nêu thiết bị + dùng làm gì.'], [4, 'So sánh ngày có và không có điện thoại.']]),
    ],
    part2: {
      situation: 'Your friend spends too much time on the phone and wants to reduce it. There are three options: deleting social media apps, using an app that limits daily phone time, or finding new hobbies. Which option is the best?',
      options: [
        { key: 'A', text: 'Deleting social media apps', prosVi: 'Hết cám dỗ ngay lập tức.', consVi: 'Khó giữ liên lạc với bạn bè; dễ cài lại.' },
        { key: 'B', text: 'Using an app that limits daily phone time', prosVi: 'Tự động nhắc, vẫn dùng được khi cần.', consVi: 'Có thể tắt giới hạn.' },
        { key: 'C', text: 'Finding new hobbies', prosVi: 'Giải quyết gốc rễ, lành mạnh.', consVi: 'Mất thời gian mới hình thành thói quen.' },
      ],
      ideasVi: ['Cần một giải pháp thực tế, không quá cực đoan → app giới hạn thời gian.', 'App giúp theo dõi số giờ, vẫn dùng khi cần học/làm.', 'Xóa app (A) khó vì cần liên lạc; sở thích mới (C) tốt nhưng chậm.'],
      vocab: [{ en: 'screen time', vi: 'thời gian nhìn màn hình' }, { en: 'daily limit', vi: 'giới hạn mỗi ngày' }, { en: 'addicted to', vi: 'nghiện' }, { en: 'be distracted', vi: 'bị xao nhãng' }, { en: 'habit', vi: 'thói quen' }, { en: 'keep in touch', vi: 'giữ liên lạc' }],
      sample: {
        best: 'B',
        text: "In my opinion, the best option is using an app that limits daily phone time. First, it is practical. The app can show how many hours my friend uses the phone and it can send a message when the limit is reached. My friend can still use the phone for study or for calling family.\n\nDeleting social media apps is a strong step, but my friend may need them to keep in touch with classmates, and it is easy to download them again. Finding new hobbies is a very good idea, but it takes a long time to build a new habit.\n\nSo, I think a time-limit app is the most useful solution, and my friend can also try a new hobby later.",
        whyNotVi: 'Xóa app (A) cực đoan và dễ cài lại; sở thích mới (C) tốt về lâu dài nhưng không giảm ngay thời gian dùng điện thoại.',
      },
    },
    part3: {
      topic: 'Technology in daily life', prompt: 'Talk about how technology has changed our daily life. You can use the ideas below or your own ideas.',
      ideas: [{ label: 'Communication', points: ['video calls', 'messages'] }, { label: 'Study and work', points: ['online lessons', 'working from home'] }, { label: 'Entertainment', points: ['streaming', 'games'] }, { label: 'Problems', points: ['less face-to-face talk', 'spending too much time online'] }],
      followUps: ['Has technology made life easier or more stressful?', 'What should parents do about children using phones?', 'What new technology would you like to see in the future?'],
      sample: 'Technology has changed our life a lot. We can talk to family by video call, study online and watch films at home. This is very convenient. However, people sometimes spend too much time on their phones and talk less to each other. I think technology is useful, but we should use it in a sensible way.',
    },
  },
  {
    id: 'vs_06', title: 'Nơi ở và khu phố', topic: 'Housing',
    part1: [
      p1('your home', [[0, 'Nhà/chung cư + sống với ai.'], [1, 'Phòng + hoạt động ở đó.'], [4, 'Một thứ muốn thêm + vì sao.']]),
      p1('your neighbourhood', [[0, 'Mô tả khu vực: yên tĩnh hay đông đúc.'], [3, 'Có/không + lý do.']]),
    ],
    part2: {
      situation: 'You are going to study at a university in a big city. You need a place to live. There are three options: living in the university dormitory, renting a flat with friends, or living with relatives. Which option is the best?',
      options: [
        { key: 'A', text: 'Living in the university dormitory', prosVi: 'Gần lớp, giá rẻ, nhiều bạn.', consVi: 'Phòng chung, nội quy.' },
        { key: 'B', text: 'Renting a flat with friends', prosVi: 'Tự do hơn, riêng tư hơn.', consVi: 'Đắt, phải lo hóa đơn, dễ mâu thuẫn.' },
        { key: 'C', text: 'Living with relatives', prosVi: 'Có người chăm sóc, ăn ở ổn.', consVi: 'Ít tự do, xa trường.' },
      ],
      ideasVi: ['Năm đầu cần rẻ và gần trường → ký túc xá.', 'Dễ làm quen bạn mới, có bảo vệ.', 'Thuê nhà (B) đắt và nhiều việc; ở nhà họ hàng (C) ít tự do và xa.'],
      vocab: [{ en: 'dormitory', vi: 'ký túc xá' }, { en: 'cost of living', vi: 'chi phí sinh hoạt' }, { en: 'close to campus', vi: 'gần khuôn viên trường' }, { en: 'privacy', vi: 'sự riêng tư' }, { en: 'rent', vi: 'tiền thuê' }, { en: 'independent', vi: 'tự lập' }],
      sample: {
        best: 'A',
        text: "I think living in the university dormitory is the best option. First, it is cheaper than renting a flat, and that is important because students do not have much money. Second, the dormitory is close to the classrooms, so I do not need to spend time or money travelling every day. It is also a good chance to make friends from different places.\n\nRenting a flat with friends gives more freedom, but the rent is high and sometimes friends argue about bills. Living with relatives is comfortable, but their house may be far from the university, and I would have less freedom.\n\nSo, a dormitory is the most suitable choice for me.",
        whyNotVi: 'Thuê nhà (B) đắt và dễ mâu thuẫn chuyện tiền; ở nhà họ hàng (C) thường xa trường và ít tự do.',
      },
    },
    part3: {
      topic: 'City life and country life', prompt: 'Talk about the differences between living in a city and living in the countryside. You can use the ideas below or your own ideas.',
      ideas: [{ label: 'Jobs', points: ['more jobs in cities', 'farming in the countryside'] }, { label: 'Environment', points: ['air pollution', 'fresh air'] }, { label: 'Cost', points: ['expensive housing', 'cheaper food'] }, { label: 'Lifestyle', points: ['busy and noisy', 'quiet and relaxed'] }],
      followUps: ['Why do many young people move to big cities?', 'Would you like to live in the countryside when you are older?', 'How can cities become better places to live?'],
      sample: 'City life and country life are very different. In a city there are more jobs, schools and shops, but it is noisy, crowded and expensive. In the countryside the air is fresh and life is quiet, but there are fewer opportunities. I would like to live in a city while I am young and move to a quieter place when I am older.',
    },
  },
  {
    id: 'vs_07', title: 'Học tập và thi cử', topic: 'Education',
    part1: [
      p1('learning new things', [[0, 'Kể 1 điều mới + học thế nào.'], [1, 'Chọn một + lý do.'], [2, 'Nơi/cách bạn học: sách, mạng, bạn bè.']]),
      p1('your daily routine', [[1, 'Giờ + hoạt động đầu tiên.'], [2, 'Chọn một + vì sao.']]),
    ],
    part2: {
      situation: 'Your friend has an important exam in one month. There are three options for preparing: studying in a group, hiring a private tutor, or studying alone with online videos. Which option is the best?',
      options: [
        { key: 'A', text: 'Studying in a group', prosVi: 'Giải thích cho nhau, vui, giữ động lực.', consVi: 'Dễ nói chuyện linh tinh.' },
        { key: 'B', text: 'Hiring a private tutor', prosVi: 'Được hướng dẫn chuyên sâu.', consVi: 'Tốn tiền, phải sắp xếp lịch.' },
        { key: 'C', text: 'Studying alone with online videos', prosVi: 'Linh hoạt, miễn phí.', consVi: 'Dễ mất tập trung, không có người hỏi.' },
      ],
      ideasVi: ['Cần động lực và hiểu bài → học nhóm.', 'Giải thích cho bạn khác giúp nhớ lâu.', 'Gia sư (B) đắt; học một mình (C) dễ xao nhãng.'],
      vocab: [{ en: 'revise', vi: 'ôn tập' }, { en: 'share knowledge', vi: 'chia sẻ kiến thức' }, { en: 'stay motivated', vi: 'giữ động lực' }, { en: 'private tutor', vi: 'gia sư riêng' }, { en: 'concentrate', vi: 'tập trung' }, { en: 'time-consuming', vi: 'tốn thời gian' }],
      sample: {
        best: 'A',
        text: "I think studying in a group is the best way to prepare for an exam. First, friends can explain difficult parts to each other. When I teach something to a friend, I understand it better and remember it longer. Second, a group helps you stay motivated, because you do not want to be the only person who is not ready.\n\nA private tutor is useful, but it costs a lot of money and my friend has only one month. Studying alone with online videos is flexible, but it is easy to open social media and lose focus, and nobody can answer your questions.\n\nSo I believe a study group is the best choice.",
        whyNotVi: 'Gia sư (B) tốn kém trong thời gian ngắn; học một mình (C) dễ xao nhãng và không có ai giải đáp.',
      },
    },
    part3: {
      topic: 'How students learn', prompt: 'Talk about what makes learning effective. You can use the ideas below or your own ideas.',
      ideas: [{ label: 'Teacher', points: ['clear explanations', 'patient and friendly'] }, { label: 'Student', points: ['study every day', 'ask questions'] }, { label: 'Methods', points: ['groups', 'online resources'] }, { label: 'Environment', points: ['quiet place', 'less phone use'] }],
      followUps: ['Is it better to study every day or just before the exam?', 'What is the role of teachers in the future?', 'Do you think exams are a good way to measure ability?'],
      sample: 'I think effective learning needs a good plan. Students should study a little every day instead of waiting for the last week. They should also ask questions when they do not understand. A quiet place and a good teacher help a lot. Most importantly, students should keep their phones away so that they can concentrate.',
    },
  },
  {
    id: 'vs_08', title: 'Bạn bè và gia đình', topic: 'Relationships',
    part1: [
      p1('your friends', [[0, 'Số lượng + ai thân nhất.'], [1, 'Tần suất + hoạt động.'], [3, 'Chọn một + lý do.']]),
      p1('your family', [[1, 'Dịp nào cả nhà tụ họp + làm gì.'], [2, 'Có/không + một kỷ niệm.']]),
    ],
    part2: {
      situation: 'Your friend feels lonely at a new university and does not know many people. There are three options: joining a student club, sharing a room with other students, or calling family every day. Which option is the best?',
      options: [
        { key: 'A', text: 'Joining a student club', prosVi: 'Gặp người cùng sở thích, hoạt động thường xuyên.', consVi: 'Cần dám tham gia ban đầu.' },
        { key: 'B', text: 'Sharing a room with other students', prosVi: 'Có người bên cạnh mỗi ngày.', consVi: 'Có thể không hợp, ít riêng tư.' },
        { key: 'C', text: 'Calling family every day', prosVi: 'Ấm lòng, được động viên.', consVi: 'Không giúp quen bạn mới.' },
      ],
      ideasVi: ['Muốn hết cô đơn cần quen người mới → câu lạc bộ.', 'Cùng sở thích nên dễ làm bạn thật sự.', 'Ở chung phòng (B) tùy may; gọi gia đình (C) chỉ an ủi tạm thời.'],
      vocab: [{ en: 'lonely', vi: 'cô đơn' }, { en: 'common interests', vi: 'sở thích chung' }, { en: 'make friends', vi: 'kết bạn' }, { en: 'take part in', vi: 'tham gia' }, { en: 'homesick', vi: 'nhớ nhà' }, { en: 'support', vi: 'sự hỗ trợ' }],
      sample: {
        best: 'A',
        text: "I think joining a student club is the best way for my friend to feel less lonely. In a club, my friend can meet people who like the same things, for example music or sports. It is much easier to make friends when you have something in common, and the club meets regularly, so friendships can grow.\n\nSharing a room could help, but it depends on luck, because your roommate may have a different lifestyle. Calling family every day is comforting, but it does not help my friend to meet new people at the university.\n\nSo, I believe joining a club is the best solution.",
        whyNotVi: 'Ở chung phòng (B) phụ thuộc may rủi; gọi gia đình (C) chỉ giảm nhớ nhà, không tạo bạn mới.',
      },
    },
    part3: {
      topic: 'Friendship', prompt: 'Talk about what makes a good friend. You can use the ideas below or your own ideas.',
      ideas: [{ label: 'Trust', points: ['keep secrets', 'be honest'] }, { label: 'Support', points: ['help in hard times', 'listen carefully'] }, { label: 'Fun', points: ['spend time together', 'share interests'] }, { label: 'Respect', points: ['accept differences', 'do not judge'] }],
      followUps: ['Is it easy to make friends as an adult? Why?', 'Do online friends count as real friends?', 'How can people keep old friendships?'],
      sample: 'A good friend is someone you can trust. He or she keeps your secrets and tells you the truth. A good friend also helps you in difficult times and listens when you are sad. Of course, friends should have fun together, but trust and support are the most important things.',
    },
  },
  {
    id: 'vs_09', title: 'Giao thông và môi trường', topic: 'Environment',
    part1: [
      p1('getting around where you live', [[0, 'Phương tiện chính + vì sao.'], [1, 'Chọn một + lý do.'], [2, 'Đánh giá + một ví dụ.']]),
      p1('being outdoors', [[0, 'Số giờ/tuần + làm gì.'], [1, 'Hoạt động yêu thích + cảm nhận.']]),
    ],
    part2: {
      situation: 'Your town has a serious traffic problem. There are three solutions: building more roads, improving the bus service, or building bike lanes to encourage cycling. Which option is the best?',
      options: [
        { key: 'A', text: 'Building more roads', prosVi: 'Đường rộng hơn, ít tắc ngắn hạn.', consVi: 'Tốn kém, khuyến khích thêm ô tô, ô nhiễm.' },
        { key: 'B', text: 'Improving the bus service', prosVi: 'Chở nhiều người, giảm xe cá nhân.', consVi: 'Cần đầu tư và thời gian.' },
        { key: 'C', text: 'Building bike lanes', prosVi: 'Rẻ, sạch, tốt cho sức khỏe.', consVi: 'Không hợp đường dài hoặc thời tiết xấu.' },
      ],
      ideasVi: ['Muốn giảm xe trên đường → xe buýt tốt hơn.', 'Một xe buýt thay cho nhiều xe máy/ô tô.', 'Mở rộng đường (A) chỉ giải quyết tạm thời; làn xe đạp (C) tốt nhưng không dành cho mọi người.'],
      vocab: [{ en: 'public transport', vi: 'giao thông công cộng' }, { en: 'traffic jam', vi: 'tắc đường' }, { en: 'reduce pollution', vi: 'giảm ô nhiễm' }, { en: 'frequent', vi: 'thường xuyên (chuyến)' }, { en: 'commute', vi: 'đi làm hằng ngày' }, { en: 'long-term solution', vi: 'giải pháp lâu dài' }],
      sample: {
        best: 'B',
        text: "In my opinion, improving the bus service is the best solution. If buses are clean, frequent and cheap, many people will leave their cars and motorbikes at home. One bus can carry fifty people, so the roads will have fewer vehicles, and the air will be cleaner.\n\nBuilding more roads looks like a good idea, but it is expensive and it usually brings even more cars, so the problem comes back. Bike lanes are healthy and cheap, but not everybody can cycle, especially old people or people who live far from the centre, and it is difficult in rain.\n\nSo, I believe better buses are the most effective answer for the town.",
        whyNotVi: 'Làm thêm đường (A) tốn kém và kéo thêm xe; làn xe đạp (C) tốt nhưng không phù hợp với mọi người và mọi thời tiết.',
      },
    },
    part3: {
      topic: 'Protecting the environment', prompt: 'Talk about what people can do to protect the environment. You can use the ideas below or your own ideas.',
      ideas: [{ label: 'At home', points: ['save water and electricity', 'sort rubbish'] }, { label: 'Transport', points: ['use buses or bikes', 'share cars'] }, { label: 'Shopping', points: ['reduce plastic bags', 'buy local food'] }, { label: 'Government', points: ['strict rules', 'plant more trees'] }],
      followUps: ['Who should do more to protect the environment, people or companies?', 'Do you think young people care about the environment?', 'What is the biggest environmental problem in your area?'],
      sample: 'There are many things people can do to protect the environment. At home, we can save water and electricity and sort rubbish. When we go out, we can use the bus or a bike instead of a car. When we shop, we can use cloth bags instead of plastic bags. If everyone does small things, the result will be big.',
    },
  },
  {
    id: 'vs_10', title: 'Công việc và tiền bạc', topic: 'Work',
    part1: [
      p1('your work or studies', [[0, 'Nói đang đi làm hay đi học + ngành.'], [1, 'Số giờ/tuần.'], [3, 'Một phần bạn thích + lý do.']]),
      p1('shopping', [[0, 'Có/không + vì sao.'], [2, 'Chọn một + lý do.']]),
    ],
    part2: {
      situation: 'Your cousin needs money to pay for university. There are three options: finding a part-time job, applying for a scholarship, or asking relatives for help. Which option is the best?',
      options: [
        { key: 'A', text: 'Finding a part-time job', prosVi: 'Có thu nhập đều, học kỹ năng, kinh nghiệm.', consVi: 'Ít thời gian học.' },
        { key: 'B', text: 'Applying for a scholarship', prosVi: 'Không phải trả lại, danh giá.', consVi: 'Cạnh tranh, không chắc nhận được.' },
        { key: 'C', text: 'Asking relatives for help', prosVi: 'Nhanh, đơn giản.', consVi: 'Phụ thuộc người khác, có thể áp lực.' },
      ],
      ideasVi: ['Cần tiền chắc chắn và đều → làm thêm.', 'Làm thêm còn cho kinh nghiệm cho CV.', 'Học bổng (B) tốt nhưng không chắc; nhờ họ hàng (C) tạo cảm giác phụ thuộc.'],
      vocab: [{ en: 'part-time job', vi: 'việc làm thêm' }, { en: 'earn money', vi: 'kiếm tiền' }, { en: 'work experience', vi: 'kinh nghiệm làm việc' }, { en: 'scholarship', vi: 'học bổng' }, { en: 'depend on', vi: 'phụ thuộc vào' }, { en: 'manage time', vi: 'quản lý thời gian' }],
      sample: {
        best: 'A',
        text: "I think finding a part-time job is the best choice for my cousin. First, a job gives regular money, so my cousin can pay for books and food. Second, it is a good chance to get experience, for example in customer service, and this will help to find a full-time job in the future.\n\nA scholarship is a great idea, but it is very competitive, and my cousin may not get it. Asking relatives for money is quick, but it is not good to depend on other people, and they may not have enough money.\n\nSo I believe a part-time job is the most useful option, but my cousin should work only a few hours so that studying stays the priority.",
        whyNotVi: 'Học bổng (B) không chắc chắn vì cạnh tranh cao; nhờ họ hàng (C) khiến bạn phụ thuộc và có thể gây áp lực cho cả hai bên.',
      },
    },
    part3: {
      topic: 'Students and part-time work', prompt: 'Talk about whether students should have part-time jobs. You can use the ideas below or your own ideas.',
      ideas: [{ label: 'Benefits', points: ['earn money', 'gain experience'] }, { label: 'Problems', points: ['less time to study', 'tired and stressed'] }, { label: 'Skills', points: ['communication', 'time management'] }, { label: 'Advice', points: ['work a few hours', 'choose a job near home'] }],
      followUps: ['What kind of part-time jobs are popular among students?', 'Should parents give their children pocket money?', 'Is it better to save money or spend it? Why?'],
      sample: 'I think students can have a part-time job if they manage their time well. They can earn money and learn skills like communication and responsibility. However, if they work too many hours, they will be tired and their results may become worse. A few hours a week is enough.',
    },
  },
];
