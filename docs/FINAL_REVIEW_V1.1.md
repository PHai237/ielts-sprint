# IELTS Sprint v1.1 — independent release review

Ngày chốt kiểm tra local: **01/12/2026, Asia/Ho_Chi_Minh**. Reviewer: Codex (AI), đối chiếu độc lập với code, dữ liệu, transcript và passage; **không phải kiểm định bởi người nghe, giáo viên hoặc giám khảo**.

## Quyết định phát hành

**Đã phát hành v1.1.** Các kiểm tra local bắt buộc đã pass, gồm Vite production build. CI Ubuntu đã pass `build`, `quality`, `deploy`; URL thật đã được kiểm tra bằng HTTP và Chromium. Không bỏ qua kiểm thử để deploy.

`origin/main` trước tích hợp: `271ed3c6360fc33d654baf322b4ee06c9f8f3c15`. `content-v1.1` là hậu duệ của main, không có divergence; đã fast-forward và push cả hai branch tới **`3160d5898ec17b50994d5aa2462334926582b827`**, không force push. Commit tiếp theo chỉ cập nhật chứng cứ/báo cáo phát hành.

## Phạm vi và bằng chứng

| Nội dung | Kết quả đo / giới hạn |
|---|---|
| Reading tiếng Việt | **371/591 (62,8%)** |
| Listening tiếng Việt | **330/460 (71,7%)** |
| Tổng tiếng Việt | **701/1.051 (66,7%)**; không tuyên bố dịch toàn bộ |
| Phạm vi ưu tiên | 14 Reading dễ: **187/187**; toàn bộ Part 1–2 Listening: **260/260**, có lời giải Việt và đã đối chiếu độc lập |
| Semantic review độc lập | **600/1.051** câu L/R: Reading **280**, Listening **320**; còn **451** câu chưa được reviewer này đọc từng câu |
| Nhãn kiểm định trong dữ liệu | **782/1.051** reviewed/corrected, gồm nhãn của đợt biên soạn trước; không đồng nghĩa 782 câu đã được kiểm định độc lập/human |
| Diagnostic | Cả hai bài Reading theo format, Listening Part 1; **15 câu grammar thực sự được chọn cố định**; Writing task và Speaking set đầu tiên đã đọc. Không nhầm 15 câu này với toàn bộ 173 câu grammar |
| Ngân hàng còn lại | Kiểm tra schema, ID, key, evidence, giới hạn từ, cue và tài sản trên toàn bộ; mẫu bổ sung phủ tất cả dạng câu hỏi L/R và cả hai nguồn |
| Writing/Speaking | Mechanical: **102 prompts / 204 Writing models**, **108 Speaking sets / 128 Part 2 models**. Đối chiếu có mục tiêu 13 chart/prompt nghi vấn; chỉ diagnostic Writing/Speaking được đọc trọn bộ. Không xác nhận band mẫu như examiner |
| Audio tĩnh | **24 MP3 / 48 part**, phủ **235/460 câu (51,1%)**: Kokoro 19 part/190 câu + nguồn gốc 5 MP3/45 câu; 225 câu còn dùng browser speech |
| Audio decode | ffprobe + giải mã toàn bộ **24/24** file; 19 Kokoro khớp SHA-256, duration, timestamp, hold và có tín hiệu trong từng đoạn thoại |
| ASR local | Whisper base.en, INT8 CPU: **115 dòng / 3 MP3 phát hành**; trung bình similarity **0,940 / 0,953 / 0,912**. Chạy lại ls_05_p1 sau sửa transcript |
| Human/native audio | **Chưa có người nghe duyệt**; không xác nhận pronunciation/naturalness. Headless Chromium đo được **0 giọng English native**; kiểm tra browser TTS bằng engine giả lập có thứ tự/giọng/pause/resume, không giả vờ đã nghe giọng thật |

Bằng chứng có ID và mẫu số: [coverage.md](generated/coverage.md), [final-semantic-audit.json](generated/final-semantic-audit.json), [final-audio-assets.json](generated/final-audio-assets.json), [final-asr.json](generated/final-asr.json), [final-resource-audit.json](generated/final-resource-audit.json), [final-build-size.json](generated/final-build-size.json).

Semantic review ở đây kiểm tra tính nhất quán câu hỏi–đáp án–passage/transcript và lời giải chính/distractor, không phải kiểm chứng mọi tuyên bố khoa học trong nguồn AI-generated, hay đọc lại từng keyword/tip như biên tập viên. Reading/Listening trước submit không lộ lời giải. Lời giải Việt được kiểm tra ở review, Sổ lỗi sai cũ/mới và Retry; giữ phần tiếng Anh để đối chiếu.

## Lỗi đã tìm và sửa

1. **Câu diagnostic rp_a1-1 suy diễn “phần thưởng” thành “tiền thưởng”.** Bỏ `financial`, hỏi đúng quan hệ quy mô–phần thưởng; giữ TRUE, sửa lời giải Việt.
2. **rp_gt_03_s1-5 có thể suy ra hai nơi giữ cọc.** Thu hẹp về thông tin nêu trực tiếp trong quảng cáo từng nhà, giữ F.
3. **rp_ac_bh_02_p1-6/13 và ls_02_p2-17 nói mạnh hơn evidence.** Bỏ đồng nhất rẻ với dễ, bỏ kết luận nhân quả từ tương quan, bỏ suy diễn tiếng ồn từ việc trao đổi với hàng xóm.
4. **Biến thể số sai `20-second`, `9 thirty`.** Sửa importer, thêm hồi quy chống nhận sai. Thêm biến thể mạo từ hợp lệ cho hai short answers; vẫn exact match, không fuzzy.
5. **Lời giải Việt:** `up to two hours` là **4 từ**; E chỉ nói rõ không cần book, không đủ căn cứ khẳng định mọi khóa khác bắt buộc đăng ký; đăng ký sớm có thể có lợi, chỉ không phải ưu tiên đang chờ dịch vụ khác; `freezer space` là sức chứa thực phẩm đông lạnh; transcript có nói `Two adults`.
6. **ls_05_p1 mâu thuẫn thứ/ngày:** ngày 5 và 12 cách đúng bảy ngày, không thể một ngày là Monday và ngày kia Tuesday. Đổi lời thoại thành `The fifth was last week`, tạo lại riêng MP3, cập nhật manifest bằng renderer, nhập lại và kiểm tra decode/ASR. Key 12 không đổi.
7. **Ngữ pháp mất context khi hiển thị.** Đưa context vào prompt; hướng dẫn nhập `nothing` cho zero article, tránh lời giải bảo để trống nhưng bị chấm là chưa trả lời. Thu hẹp hai câu diagnostic về các từ nối/thì được yêu cầu rõ ràng, tránh chấm sai một cách dùng khác vẫn hợp ngữ pháp. Sửa một câu judge của cùng điểm ngữ pháp vốn đánh dấu câu đúng ngữ pháp là sai.
8. **Nghe lại cue không dừng:** sự kiện seek xóa mốc dừng của chính nút phát. Giữ mốc cho seek do nút tạo ra, vẫn cho người học tua tự do sau đó. Production test kiểm tra audio thực dừng ở cuối cue.
9. **Mock MP3 reload lặp thời gian đọc câu hỏi.** Lưu hold đã qua và deadline vào session; reload tiếp tục phần còn lại. MP3 chuyển sang TTS dùng vị trí dòng hiện tại; không phát lại từ đầu một cách vô ý.
10. **Nút tải offline có thể không hiện lần đầu:** cập nhật khi worker bắt đầu control. Audio chưa tải khi offline có thông báo cụ thể và fallback. Sổ lỗi sai v1.0 thiếu snapshot tiếng Việt tra lời giải hiện hành mà không reset progress.
11. **Nhãn reviewed không được thực thi cho band/plan.** Chỉ quy đổi band cho 40 câu đã reviewed/corrected; đề bổ sung vẫn làm/chấm raw được, có nhãn không band. Plan lọc nội dung reviewed, mock ưu tiên đề đủ kiểm định. Có mock Reading đầy đủ cho Academic/GT và Listening đầy đủ; không bỏ tính năng mock/Overall.
12. **Hai lỗi dữ kiện Writing không được nêu như lỗi mẫu:** bỏ chi tiết căn hộ hai phòng ngủ không có trong chart; sửa Engineering đứng thứ hai về applications (Health sciences cao hơn). Giữ lỗi ngôn ngữ cố ý trong bài mẫu thấp hơn cùng giới hạn của mẫu. Nhãn band là mục tiêu của nguồn, không phải chứng nhận.
13. **Audit số Writing báo sai:** đọc đủ số có dấu phẩy, tên series/nhóm tuổi và đơn vị nghìn. 45 cảnh báo ban đầu giảm còn **11**, là tổng/hiệu và năm giao nhau suy ra từ chart, không phải 11 lỗi đã xác nhận. Ví dụ 34+21+17=72; 100−72=28; 74−26=48; 31+22=53. Không tự sửa mọi cảnh báo thành dữ liệu khác.
14. **Resource metadata chưa kiểm tra hoặc sai tên:** xác minh riêng từng trang; sửa hai ELLLO URL sang host `www` mà công cụ mở được, tên My Day và Weekend Work, Wildlife, and Art; cập nhật ESL-Lab/audio/điều khoản, ghi rõ IDP 403 thay vì khẳng định truy cập được.
15. Bỏ Python bytecode vô tình được commit, thêm ignore. Regeneration test giờ so sánh cả Listening và xóa thư mục tạm. Main E2E có watchdog/cleanup; workflow preview có `trap`, E2E và production step giới hạn 5 phút.

Không thêm backend, tài khoản, endpoint TTS, API key hoặc dịch vụ trả phí. Không thiết kế lại UI. Các sửa dữ liệu nằm ở importer/sidecar, không vá JSON phát hành bằng tay.

## Chấm điểm và học liệu bổ sung

Unit tests kiểm tra exact matching, chẩn đoán gần đúng tách khỏi điểm, band L/R chỉ cho 40 câu, bảng Academic/GT khác nhau và làm tròn Overall khi đủ bốn band. Không tự sinh band Writing/Speaking. Không reset lịch sử; các snapshot cũ không bị âm thầm chấm lại theo key mới.

**Không loại thêm câu nào.** Giữ 5 loại bỏ v1.0 trong manifest: 1 Reading vượt giới hạn từ (đề GT03 còn 39 câu, không band), 1 nhóm map không có hình và 3 section thiếu audio trong nguồn. 269 câu chưa có nhãn kiểm định không dùng để tạo band đáng tin cậy; vẫn có thể luyện như nội dung bổ sung.

21 resource đều chỉ là link: 9 British Council LearnEnglish A2/B1, 5 ESL-Lab Easy, 3 ELLLO A2, IDP, British Council IELTS, STUDY4 và IELTS Online Tests. **19 trang mở được**; IDP bị 403 và trang British Council IELTS chưa xác minh do timeout. Không kết luận hai link đó chết. Không xác minh quyền truy cập mọi quiz cần tài khoản hay nghe hết audio. Không gọi STUDY4 là toàn bộ miễn phí. [Điều khoản ESL-Lab](https://www.esl-lab.com/copyright_terms/) cho phép học cá nhân trực tuyến; không nhập audio/transcript vào ứng dụng.

Lộ trình sáu ngày phù hợp về ưu tiên cho mức ~4.5 hướng 5.5: Part 1–2, Reading dễ, chữa lỗi, viết theo checklist, nói có ghi âm và một buổi mock. Bài khó là luyện thêm. Ngày trước thi nhẹ, thời lượng mock không bị co thành “đủ bài”. Đây là ôn cấp tốc, không bảo đảm tăng một band trong sáu ngày. Ngày thi giữ **06/12/2026, UTC+7**.

## Audio, giấy phép và offline

Kokoro-82M được [model card](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/README.md) công bố Apache-2.0; [mã Kokoro](https://github.com/hexgrad/kokoro/blob/main/LICENSE) cũng Apache-2.0. [VOICES.md](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) nằm trong model repository, chưa tìm thấy giấy phép riêng của từng voice; không kiểm toán được training data. Không giả làm giọng người cụ thể. Không có giọng Australian trong model: phần AU dùng British approximation và được ghi trong tài liệu. Công cụ Python/model/ffmpeg không ship vào website.

Nội dung nguồn CC0 và CC BY 4.0 giữ attribution/commit, AI disclosure và nhãn synthetic. ASR có cờ tên riêng/spelling cần người nghe kiểm tra tiếp; sai khác `492216` so với `four nine, double two, one six` là cách biểu diễn cùng mã, không chứng minh audio thiếu. Browser TTS offline phụ thuộc giọng cài trên thiết bị; không bảo đảm giọng remote dùng được khi mất mạng.

| Dung lượng | v1.0 | v1.1 |
|---|---:|---:|
| Tổng build | 13.561.406 bytes / 24 files | **59.605.349 bytes / 44 files** |
| Tổng MP3 | — | **55.164.024 bytes** |
| MP3 Kokoro mới | 0 | **45.361.047 bytes** |
| JavaScript gzip | 161,62 kB | **168,88 kB** |
| Precache lần đầu | — | **23 files / 16.428.316 bytes** |

Không bắt tải toàn bộ 45 MB Kokoro khi mở trang. Precache gồm shell/data, 5 MP3 gốc và 1 Kokoro diagnostic; 18 Kokoro khác tải theo yêu cầu vào cache riêng. Lần đầu vẫn cần mạng và thời gian hoàn thành cache. Worker hash đổi khi shell/data đổi; update chờ tab cũ đóng, dọn cache shell cũ và giữ cache audio/progress. E2E đã kiểm tra cold install, update, activation, offline reload, MP3 đã tải, MP3 thiếu, Range 206 đầu/cuối file. Không đưa `.nojekyll` vào required `cache.addAll`.

## Kiểm thử thực tế

Windows, Node 24.21.0/npm 12.2.x, dependency và `@types/react` từ lockfile thực tế:

| Lệnh / kiểm tra | Kết quả |
|---|---|
| `npm ci` | Pass, 199 packages, audit lúc cài không báo vulnerability |
| `npm run lint` | Pass |
| `npm run typecheck` | Pass |
| `npm test` với ffprobe/PATH và hai clone đúng pinned commit | **79/79, 0 fail, 0 skipped**; regeneration so sánh cả 6 data files |
| `npm run build` | **Pass, Vite 6.4.6**; cảnh báo annotation dependency không chặn build |
| `npm run e2e` với Vite preview của build | **23/23**; có hồi quy notebook v1.0/Retry Việt |
| `npm run e2e:production` | **9/9**; strict `/ielts-sprint/`, không root fallback; cleanup Chromium/server được log |
| Responsive | 390×844, 1280×800, 1920×1080 không tràn ngang trên các route kiểm tra |
| Ảnh thực tế | Đã xem Reading review mobile/light, desktop/dark và bốn map; tạo thêm review light/dark ở 390/1920. Desktop 1280 có screenshot E2E. Không phải thử trên điện thoại vật lý |
| `git diff --check` | Pass |

Workflow dùng `npm ci`; deploy phụ thuộc **cả build và quality**. Quality dùng artifact Pages thật. Timeout SW ready 20s, controller 10s, check 90s, suite 240s; production Actions step 5 phút. Giữ bản sửa nguyên nhân `.nojekyll` làm worker không install; không skip để thông qua gate. CI không clone hai kho authoring, nên test regeneration có điều kiện môi trường; nó đã chạy local không skip, các test schema/key/stable-ID chạy trong CI.

## Xác minh phát hành

- Commit code: **`3160d5898ec17b50994d5aa2462334926582b827`**.
- [Actions run 46494205722](https://github.com/PHai237/ielts-sprint/actions/runs/46494205722): **build, quality, deploy đều success**. Ubuntu/Node 22: **78/78** tests (test tái tạo cần sibling clones chạy riêng local), E2E **23/23**, production **9/9**. Bước Pages/offline chạy khoảng **39,7 giây**, log cleanup hoàn tất; không treo 35 phút.
- [Website production](https://phai237.github.io/ielts-sprint/) kiểm tra lúc **02:24 ngày 01/12/2026 UTC+7**: HTTP 200 cho index, data Reading/Listening, Kokoro manifest và SW; JSON trùng bản đã review.
- MP3 đã sửa `ls_05_p1.002b06d2.mp3` HTTP 200, SHA-256 trùng manifest. Chromium ở URL thật: worker control, đề diagnostic đã sửa, lời giải Việt sau submit, MP3 phát được, reload/offline vẫn nghe và giữ attempts. Bằng chứng: [final-production.json](generated/final-production.json).
- Push gói Git lớn từng gặp HTTP 408. Đã chuyển các blob audio qua GitHub Git Database API, kiểm tra SHA từng blob, rồi push nguyên lịch sử commit qua Git. Nhánh chuyển tạm đã xóa sau khi main nhận đủ. Không đổi nội dung MP3/commit và không bypass CI.

## Giới hạn bàn giao

- Chưa dịch 350 lời giải L/R; coverage trên là số thật. Bài Writing/Speaking, một số hướng dẫn chuyên sâu còn tiếng Anh.
- 451 câu L/R chưa được reviewer này đọc từng câu; 269 chưa có nhãn semantic. Không gọi đây là full-bank semantic audit.
- Không có human Vietnamese review, native listening/prosody approval, thiết bị mobile vật lý hoặc Safari/iOS verification. ASR không thay thế các bước đó.
- Bản sửa giúp website dùng được để ôn tập hôm nay; không chứng nhận độ khó như đề IELTS chính thức và không hứa band thực tế.
