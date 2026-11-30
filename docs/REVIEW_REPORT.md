# Production review — 30/11/2026

## Follow-up: Pages CI hang

Repository now exists at `PHai237/ielts-sprint` on `main`; the paragraphs below retain the original review's pre-Git snapshot.

Downloaded the Pages artifact from [cancelled run 46363729123](https://github.com/PHai237/ielts-sprint/actions/runs/46363729123). Its tar excludes `.nojekyll`, while `sw.js` still requires it in `cache.addAll`. A 404 aborts worker installation. The unbounded `page.evaluate(() => navigator.serviceWorker.ready)` then waits indefinitely; default Playwright locator timeouts do not limit `evaluate`.

The importer/UI were untouched. `scripts/offline.ts` now excludes hidden host metadata from cached resources. `e2e/production.mjs` models the artifact's missing dotfiles, bounds SW readiness/controller/checks/suite, logs before/after each check plus diagnostics, and encloses startup in resource cleanup. Workflow retains all mandatory tests and sets a five-minute timeout on the production-check step.

Failure paths were exercised deliberately: the old artifact produces `.nojekyll` 404, a 20-second readiness timeout, exit 1 and cleanup; an invalid Chromium executable also produces exit 1 and server cleanup. These failures are expected regression evidence, not skipped tests. Current validation and remote CI results are in the follow-up section of `STATUS.md`.

Đã kiểm tra và sửa trực tiếp trên MVP, giữ bố cục, màu sắc, các màn hình và kiến trúc React/Vite tĩnh. Vite production build đã chạy thành công bằng dependency thật. Đây là kết quả local; chưa push hoặc deploy lên GitHub Pages. Thư mục làm việc ban đầu không có `.git` hay remote, nên chưa có commit, Git diff hoặc một lần chạy Actions thật.

## Kiểm thử thực tế

Môi trường: Windows, PowerShell, Node **24.21.0**, npm **12.2.1**; Playwright **1.65.1**, Chromium **159.0.8154.6**. CI dùng Node 22; chưa chạy CI Linux trong phiên này.

| Lệnh | Kết quả |
|---|---|
| `npm install` | Thành công, tạo `package-lock.json` |
| `npm ci` | Thành công sau khi dừng Vite preview đang khóa native module trên Windows |
| `npm run lint` | Thành công, 0 lỗi/cảnh báo |
| `npm run typecheck` | Thành công với TypeScript 5.9.3, `@types/react` 19.3.3, React 19.3.1 thật |
| `npm test` | **57/57 pass**, gồm schema/key, evidence/anchor, số câu thực tế, scoring, band, timer, state, plan, speech |
| `npm run build` | **Thành công**, Vite 6.4.6; JS 531.82 kB / gzip 161.62 kB; CSS 45.83 kB / gzip 8.59 kB |
| `BASE_URL=http://127.0.0.1:4173/ npm run e2e` | **23/23 pass**, trên Vite build cuối |
| `npm run e2e:production` | **6/6 pass**, server riêng mount đúng `/ielts-sprint/`, không fallback asset về `/` |
| `npm audit` | **0 vulnerabilities** sau cập nhật Zod |
| Import lại từ commit nguồn đã pin | Thành công, giữ 1.051 câu L/R; 5 mục loại, 1 cảnh báo đã biết |

Build có hai cảnh báo chú thích `@__PURE__` trong dependency Zod; Rollup loại chú thích, build vẫn thành công. npm thông báo ESLint 9 đã hết hỗ trợ; lint vẫn chạy được. Không dùng `audit fix --force`. Zod được nâng từ 3 lên 4.6.7 để xử lý advisory GHSA-mrhx-c7xc-m3w5 do audit báo, rồi chạy lại kiểm tra schema/import/typecheck/build. Hình dạng dữ liệu và state version vẫn giữ nguyên.

Lỗi trong quá trình kiểm tra cũng đã được xử lý: lần `npm ci` đầu bị EPERM do preview đang chạy; các vòng kiểm tra mở rộng đầu còn phát hiện lỗi replay và cần tách log hội thoại practice/mock trong chính test. Kết quả cuối thay thế các lần chạy thất bại đó.

## Lỗi đã phát hiện và sửa

| Vấn đề | Sửa và bằng chứng |
|---|---|
| Deploy không bị chặn bởi typecheck/E2E | `deploy.needs: [build, quality]`; lint/typecheck/unit/build là bước bắt buộc; quality dùng đúng artifact deploy. PR chỉ kiểm tra; deploy chỉ từ `main`. Mọi cài đặt CI dùng `npm ci`. Chưa xác nhận bằng một lần chạy GitHub Actions thật. |
| Chưa có lint/lockfile | Thêm ESLint (cả quy tắc hooks), sửa regex escape không cần thiết, xử lý biến bỏ qua và directive thừa; lockfile đã kiểm chứng bằng `npm ci`. |
| Lazy data và MP3 không dùng được khi tải lại offline | Plugin build sinh service worker có cache theo hash, scope theo repo. Cache HTML/JS/CSS/JSON/SVG/MP3; hỗ trợ audio Range 206, cả suffix ranges; dọn cache cũ của riêng scope. E2E kiểm tra cold reload, các bộ dữ liệu chưa mở trước đó, phát MP3 và Range khi mất mạng. |
| Dừng khi giọng đang tải vẫn có thể phát lại | `ScriptPlayer` kiểm tra generation sau khi chờ voices; test dừng trong lúc đang chờ. Không có giọng English thì báo lỗi cụ thể. |
| Guard TTS có thể nhảy sang thoại tiếp dù chưa nghe xong; timer còn sống sau lỗi/dừng | Guard giờ dừng và báo lỗi, giữ vị trí để thử lại; hủy guard khi kết thúc/lỗi/dừng. Không tự bỏ qua nội dung chưa nghe. |
| Lùi 2 thoại khi đang pause có thể quay về đầu | Bỏ player đã reset để lần play tiếp dùng đúng vị trí đã lưu; E2E xác nhận quay về đúng thoại thứ 3 sau 5 thoại. |
| Practice không nghe lại từ đầu sau khi phát hết | Reset MP3 tại end; với speech, restart từ 0 khi đã hết script. Cả hai được kiểm tra trên browser. |
| Hẹn chuyển part có thể còn chạy sau khi rời trang | Lưu và hủy timer chuyển part khi unmount. Mock E2E xác nhận từng thoại trong cả 4 part xuất hiện đúng thứ tự, đúng một lần. |
| Import JSON chỉ kiểm tra vài field, có thể nhận state làm crash UI | Validate settings/ngày thật, attempts, mistakes, drafts, sessions, vocab, mocks, highlights; giới hạn file 5 MB trước parse. Test từ chối nested state lỗi; E2E export/import state thật. |
| Mock 60 phút bị co còn vài chục phút trong lộ trình | Giữ nguyên thời gian bài thi, bớt kỹ năng nếu thiếu giờ và thông báo chỉ thi từng kỹ năng. Các ngày khác vừa ngân sách ở mọi mức slider 60–300 phút. |
| Dashboard ghép band của những mock khác nhau thành Overall “gần nhất” | Overall lấy đủ 4 kỹ năng trong chính mock gần nhất; thêm E2E chống ghép chéo mock. |
| Hiển thị 0 buổi/0 từ khi chưa học; thiếu nhãn ước lượng tại một số nơi | Chưa có hoạt động thì hiển thị `—`/“Chưa làm bài”; thêm “ước lượng” cho L/R ở Dashboard và kết quả mock. Sửa câu mô tả đầu vào/đầu ra, thông báo sau ngày thi. |

## Chấm điểm và học liệu

Đã đối chiếu [mốc chấm điểm và quy tắc Overall của IELTS](https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail). L/R chỉ quy đổi cho 40 câu; Overall chỉ có khi đủ bốn band, làm tròn đến 0,5. Các mức trung gian là bảng tham khảo, không phải ngưỡng chính thức cho mọi đề. Không sinh band Writing/Speaking/pronunciation. Text chỉ nhận variant có sẵn sau normalisation và giới hạn từ; lỗi chính tả/số nhiều chỉ là chẩn đoán, vẫn sai. Không thêm fuzzy acceptance.

Tự chạy lại kiểm tra toàn bộ **591 Reading + 460 Listening**. Trước đây test mang tên “evidence quotes are verbatim” thực ra chưa assert evidence; nay đã assert mọi quote/anchor, đồng thời đếm lại số câu từ part/passage thay vì chỉ kiểm tra ID tồn tại. Mọi câu Listening hiện có cue hợp lệ. Điều này xác nhận cấu trúc và tính nhất quán, **không chứng minh mọi answer key đúng về nghĩa**.

Đọc đối chiếu mẫu ở `rp_a1`, `rp_gt_01_s1`, `ls_t1_p1`, `ls_t1_p2` và MP3 `aid-band8-test1` sections 1–3; tập trung TFNG, completion, matching, các câu số liệu và phương án gây nhiễu. Đã sửa qua importer, rồi tái xuất:

- GT câu 1: “same for everyone” còn có thể chọn choir; thu hẹp thành khóa **nói rõ không có concessionary rate**, giữ key C và sửa explanation.
- GT câu 9: câu hỏi về “drink type” nhưng key là “covered water bottles”; sửa stem hỏi vật được phép mang vào.
- Listening Part 2 câu 13: 120 chỗ thường cộng 12 accessible bays khiến tổng 132 cũng hợp lý; ghi rõ **excluding accessible bays**, giữ key 120.
- Transcript Part 2: 7–10 a.m. là 3 giờ, sửa mô tả “two hours” thành “three hours”.
- MP3 câu 8: cue “morning” đầu tiên nói về cân hàng, không phải giờ pickup; trỏ đúng thoại pickup. Bổ sung 15 cue choice qua đọc transcript trực tiếp.

Tái xuất dùng hai sparse clones đúng commit trong `DATA_SOURCES.md` và `--skip-audio`. ffprobe đo file gốc; giữ nguyên năm MP3 đã nén, không tạo âm thanh mới. Chi tiết modifications lưu trong importer/source notes và tài liệu nguồn. Không sửa trực tiếp JSON. 39 câu của `rt_gt_03` vẫn được ghi đúng và không quy band; không bổ sung câu giả để đủ 40.

Chưa duyệt ngữ nghĩa toàn bộ ngân hàng, chưa nghe và đối chiếu từng giây của năm MP3. Writing/Speaking models và difficulty do nguồn tự gán, chưa được giáo viên IELTS chuẩn hóa. Không dùng các số này như dự báo điểm thi thật.

## Lộ trình cho 4.5 → 5.5

Sáu ngày đúng **30/11–05/12/2026**, ngày thi **06/12/2026**, UTC+7. Thứ tự hiện tại hợp lý cho ôn cấp tốc: diagnostic → L/R Part 1–2 và bài dễ → Writing Task 2 → Speaking/Task 1 → mock → ôn lỗi và nghỉ. Giữ ngày trước thi tối đa 150 phút; mặc định 210 phút đủ mock 170 phút và chữa 40 phút. Không rút bài Reading/Writing 60 phút khi giảm ngân sách.

Đây là đánh giá về tính khả dụng của kế hoạch, không phải bằng chứng tăng một band trong sáu ngày. Người học nên ưu tiên sửa lỗi lặp lại, chính tả/số liệu, trả lời đủ ý và một đề mẫu chính thức; không ép làm hết ngân hàng. MP3 band khoảng 8 đã có cảnh báo khó; speech Part 1–2 phù hợp mục tiêu hơn, nhưng cần giọng English trên máy.

## Browser, audio và mobile

E2E kiểm tra thao tác thật trên Chromium: onboarding, autosave/refresh, đánh dấu/highlight, nộp bài/evidence, timer hết hạn, MP3 playback/replay, Writing draft/clipboard, Speaking ghi âm bằng **fake microphone**, quiz, mistake retry, mock Overall và import/export.

Responsive: 9 trang ở **390×844, 1280×800, 1920×1080**, chụp ảnh và đo overflow; có dark mode. Đã xem trực tiếp ảnh Dashboard desktop, Reading mobile và Plan mobile; bố cục đọc được, không cần thay UI. Ảnh nằm ở `.e2e/shots/` (local, không commit). Đây là viewport emulation, **chưa phải kiểm thử Safari/iPhone/Android hoặc micro thật**.

Chromium môi trường này trả **0 English voices**. Bởi vậy không khẳng định đã nghe giọng thật, phát âm tốt hay tự chọn đúng accent trên thiết bị người học. ScriptPlayer unit test và browser mock kiểm tra English lang, thứ tự, pause/resume (phát lại đầu câu đang dừng), lùi thoại, nghe lại, không transcript trước nộp, tự chuyển 4 part một lần, 2 phút review rồi tự nộp. Giọng browser có thể cần mạng; offline TTS chỉ dùng được khi thiết bị có giọng local phù hợp. Khi bị ngắt/reload, mock tiếp tục từ vị trí lưu gần nhất, không phải cơ chế chống gian lận.

## Nghiên cứu MP3 tĩnh miễn phí

Piper là phương án chạy local lúc chuẩn bị dữ liệu, xuất WAV rồi chuyển MP3; website chỉ tải file. Xác minh bằng [CLI chính thức](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/CLI.md). Có thể gán model theo người nói và ghép khoảng nghỉ từ transcript.

Chưa triển khai vào release: chưa có mẫu được nghe duyệt; quyền engine không thay thế quyền voice/dataset. [Hướng dẫn licensing của Piper](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md) phân biệt engine GPL-3.0-or-later với quyền từng voice. [Lessac model card](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/lessac/medium/MODEL_CARD) dẫn tới licence dataset riêng; không coi toàn bộ voice bank là MIT hoặc tự do tái phân phối. Cần chọn một voice có chuỗi nguồn/quyền phù hợp, pin version và nghe kiểm tra tên riêng, spelling, số tiền, giờ, hội thoại trước khi tạo hàng loạt. Việc này không được chặn deploy hiện tại.

## Nguồn, giấy phép và giới hạn

Đọc lại licence/manifest tại đúng hai commit nguồn. BandReady content là CC0 theo [manifest pinned](https://github.com/Luxshan2000/ielts-prep/blob/b0987410f4510d67447daf81fad18f8d31e13c08/content/core-en/manifest.json); code nguồn của họ là MIT và không dùng lại. IELTS AI Dataset công bố CC BY 4.0; giữ tác giả, link repo, modifications, thêm link licence và bản licence local. Trang Sources nêu AI-assisted/AI-generated, synthetic audio, không phải đề thật, không liên kết IELTS Partners. Đây là kiểm tra công bố nguồn/licence, không xác minh độc lập quyền của mọi tác giả đối với mọi dữ liệu gốc.

Các giới hạn còn lại: TTS trên máy thật; mic thật; hiệu lực trình duyệt Safari/Firefox; duyệt ngữ nghĩa toàn bộ ngân hàng; cache bị người dùng/OS xóa; LocalStorage theo thiết bị và bản ghi mất khi reload nếu chưa tải xuống. Service worker cần HTTPS/localhost, lần tải đầu khoảng **13,56 MB**; đợi cache hoàn tất trước khi ngắt mạng. Các trang tài liệu chính thức bên ngoài cần internet. Đóng tab bản cũ rồi mở lại để kích hoạt bản cập nhật. Không có backend, API key, LLM call hay dịch vụ trả phí được thêm vào runtime.

## Các bước deploy

1. Đưa source và lockfile vào repository GitHub của người dùng, nhánh `main`; bỏ qua `node_modules`, `dist`, `.e2e`, `.review`. Thư mục `.review` chỉ chứa nguồn/tool kiểm tra local.
2. Settings → Pages → Source: **GitHub Actions**. Giữ workflow đã sửa; không bỏ các điều kiện bắt buộc hoặc chuyển thành `continue-on-error`.
3. Push/dispatch trên `main`; xác nhận cả `build` và `quality` xanh, sau đó `deploy` thành công. Chưa làm bước này trong phiên review.
4. Mở `https://<user>.github.io/<repo>/#/reading`, reload; kiểm tra SVG/MP3/JSON không 404. Dùng tên repo bất kỳ vì `base: './'` và hash router; E2E đã xác minh repo subpath mô phỏng.
5. Trên điện thoại/laptop người học: thử một part MP3, một part speech, pause/resume, giọng English, micro và tải bản ghi. Đợi cache, bật airplane mode, reload và thử một bài chưa mở trước đó. Nếu không có English voice, dùng MP3/nguồn chính thức có audio hoặc cài giọng English local.

Không báo website đã live chỉ từ build/E2E local. GitHub Actions, URL thực tế và âm thanh trên thiết bị người học là các bước xác nhận sau khi có repository.
