# VSTEP Sprint B1

Website ôn thi **VSTEP.3-5** cấp tốc cho người Việt (chuẩn đầu ra giả định **B1 – bậc 3**, mục tiêu luyện mặc định **5.5/10**, ngày thi mặc định 06/12/2026 — đổi được trong Cài đặt). Chạy hoàn toàn tĩnh trên GitHub Pages: **không backend, không API key, không LLM, không đăng nhập**. Tiến độ lưu trong trình duyệt (LocalStorage), có xuất/nhập JSON. Giao diện tiếng Việt, nội dung bài thi tiếng Anh. Website độc lập, **không phải của đơn vị tổ chức kỳ thi VSTEP**, và mọi điểm hiển thị chỉ là **ước lượng luyện tập**.

> Dự án này được chuyển từ *IELTS Sprint v1.1*. Bản IELTS còn nguyên ở tag `ielts-v1.1` và nhánh `ielts-v1.1-archive`; chi tiết chuyển đổi, số lượng thật và giới hạn: [docs/VSTEP_CONVERSION_REPORT.md](docs/VSTEP_CONVERSION_REPORT.md).

**Có gì:** Dashboard đếm ngược + nhiệm vụ hôm nay · Lộ trình cấp tốc 5 ngày học + ngày thi (tính theo ngày hôm nay và ngày thi) · Kiểm tra đầu vào ngắn · **Listening** 3 phần/35 câu (8 đoạn ngắn + 3 hội thoại + 3 bài nói; luyện tập có nghe lại/tốc độ/transcript, thi thử phát một lần) · **Reading** 4 bài/40 câu/60 phút (2 cột, tô sáng, đánh dấu, timer, tự lưu, xem bằng chứng) · **Writing** Task 1 email ~120 từ (1/3 điểm) và Task 2 essay ~250 từ (2/3 điểm), có hướng dẫn tiếng Việt, bài mẫu B1, đếm từ, timer, checklist và nút sao chép bài + prompt chấm VSTEP cho AI bên ngoài · **Speaking** 3 phần/12 phút (Part 1 tương tác, Part 2 chọn 1 trong 3 giải pháp, Part 3 phát triển chủ đề với sơ đồ ý tưởng), ghi âm/nghe lại/tải về · Từ vựng (flashcard + trắc nghiệm), ngữ pháp · Sổ lỗi sai + luyện lại · Thi thử đủ 4 kỹ năng · Cấu trúc đề & thang điểm · Nguồn luyện bổ sung (link).

**Điểm số (không dùng bảng IELTS):** mỗi kỹ năng 0–10, bước 0.5; điểm trung bình 4 kỹ năng làm tròn 0.5; dưới 4.0 chưa đạt bậc 3 · 4.0–5.5 B1 · 6.0–8.0 B2 · 8.5–10 C1. Listening/Reading chỉ có điểm ước lượng (tỷ lệ đúng quy về thang 10) khi làm đủ đề 35/40 câu; Writing/Speaking **không bao giờ được app chấm** — bạn nhập điểm từ giáo viên/công cụ ngoài; Overall chỉ hiện khi đủ cả 4 kỹ năng của cùng một lần thi thử. Chi tiết: [docs/VSTEP_CONVERSION_REPORT.md](docs/VSTEP_CONVERSION_REPORT.md#điểm-số).

Học liệu và giấy phép: [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md). Tình trạng & kết quả test: [docs/STATUS.md](docs/STATUS.md).

## Chạy local

Yêu cầu Node.js ≥ 20.

```bash
npm ci
npm run dev          # http://localhost:5173
npm test             # unit + kiểm tra bộ dữ liệu (node:test qua tsx)
npm run lint         # ESLint + quy tắc React hooks
npm run typecheck    # TypeScript strict
npm run build        # xuất ra dist/
npx vite preview --port 4173
BASE_URL=http://localhost:4173/ npm run e2e   # cần `npx playwright install chromium` lần đầu
npm run e2e:production # tự mở server ở /ielts-sprint/, kiểm tra offline + audio + giọng đọc mô phỏng
```

Dữ liệu VSTEP đã được tạo sẵn trong `public/data/vstep-*.json` và `public/audio/vstep/`. Muốn tạo lại:

```bash
npm run build-vstep   # đọc scripts/content/vstep/** → public/data/vstep-*.json (kiểm tra zod, đáp án, bằng chứng, độ dài)
# audio mới/đổi kịch bản (Kokoro-82M, môi trường .venv-tts cục bộ, xem docs/AUDIO_GENERATION.md):
.venv-tts/Scripts/python scripts/audio/render_listening.py --data public/data/vstep-listening.json --out public/audio/vstep --speed 0.85 --precache --parts <id…>
npm run build-vstep   # gắn lại audio theo hash kịch bản
```

Không sửa tay `public/data/*.json`. Dữ liệu IELTS cũ (lưu trữ) vẫn có `npm run import-data` (cần hai repo nguồn, xem DATA_SOURCES).

## Deploy lên GitHub Pages (miễn phí)

Repository giữ tên `ielts-sprint` để URL không đổi: **https://phai237.github.io/ielts-sprint/**.

1. Đẩy lên nhánh `main`; trên GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Workflow `.github/workflows/deploy.yml` chạy `npm ci`, lint, typecheck, unit/dataset test và Vite build; job `quality` tải đúng artifact đó để chạy E2E và kiểm tra subpath/offline (mỗi bước có `timeout-minutes: 5`, dọn trình duyệt và server). Chỉ deploy khi **cả build và quality thành công**.

Ghi chú:
- `vite.config.ts` dùng `base: './'` và router dạng hash, nên không cần sửa base theo tên repo.
- Service worker tạo theo phiên bản, **chỉ precache bản VSTEP** (shell, `vstep-*.json`, từ vựng, ngữ pháp, MP3 VSTEP ≈ 14 MB). Dữ liệu và audio IELTS lưu trữ vẫn nằm trong thư mục deploy nhưng không được app tải và không precache. Khi cập nhật, service worker xoá cache cũ của bản IELTS. Không đưa file bắt đầu bằng dấu chấm (`.nojekyll`) vào danh sách precache — lỗi này từng làm service worker treo.
- Ghi âm Speaking cần HTTPS (GitHub Pages có sẵn) và quyền micro.
- Tiến độ VSTEP dùng khoá LocalStorage riêng `vstep-sprint:v1`; tiến độ IELTS cũ (`ielts-sprint:v1`) không bị xoá nhưng không bao giờ được trộn vào thống kê VSTEP (Cài đặt có nút tải bản sao lưu).

## Cấu trúc

```
src/
  lib/          schema (zod), scoring, vstep (điểm 0–10, bậc B1/B2/C1), storage, progress (sổ lỗi, điểm yếu), plan (lộ trình), speech, timer, router
  components/   Layout, Questions, Passage (tô sáng), Recorder, ui
  content/      hướng dẫn Writing, nguồn luyện bổ sung (tiếng Việt, link-only)
  pages/        Home (tổng quan, lộ trình, cấu trúc đề, nguồn), Listening, Reading, Writing, Speaking, Vocab, Grammar, Mistakes, Setup (onboarding, cài đặt, kiểm tra đầu vào, thi thử)
scripts/
  build-vstep.ts      scripts/content/vstep/** → public/data/vstep-*.json (có kiểm tra)
  content/vstep/      kịch bản Listening, bài Reading, đề Writing, bộ Speaking, kiểm tra đầu vào (nguyên bản, CC0)
  audio/              render Kokoro-82M, QA bằng Whisper
  import-data.ts      (lưu trữ) import IELTS
tests/          unit + dataset tests        e2e/run.mjs, e2e/production.mjs   Playwright
public/data     JSON học liệu (vstep-*.json = bản đang dùng; còn lại là kho IELTS lưu trữ)   public/audio/vstep   MP3 VSTEP
```

## Giấy phép

- Mã nguồn: MIT.
- Học liệu VSTEP viết riêng cho dự án (Listening, Reading, Writing, Speaking, lời giải, hướng dẫn): CC0-1.0, soạn với hỗ trợ AI, **chưa có giáo viên hoặc người bản ngữ duyệt**. Từ vựng/ngữ pháp/câu hỏi Speaking Part 1 tái sử dụng từ BandReady (CC0-1.0). Kho IELTS lưu trữ giữ giấy phép gốc (BandReady CC0-1.0; IELTS AI Dataset CC BY 4.0 — ghi công trong `docs/DATA_SOURCES.md` và `public/licenses/`).
- Audio Listening là giọng đọc máy (Kokoro-82M, Apache-2.0), không phải bản thu chính thức. Chưa có người nghe và duyệt chất lượng phát âm.
- VSTEP là kỳ thi của Việt Nam; dự án độc lập, không liên kết hay được đơn vị tổ chức kỳ thi xác nhận. IELTS là nhãn hiệu của British Council, IDP: IELTS Australia và Cambridge University Press & Assessment.

Lịch sử đánh giá bản IELTS: [docs/REVIEW_REPORT.md](docs/REVIEW_REPORT.md), [docs/FINAL_REVIEW_V1.1.md](docs/FINAL_REVIEW_V1.1.md).
