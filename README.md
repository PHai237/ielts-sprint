# IELTS Sprint 5.5

Website ôn thi IELTS cấp tốc 6 ngày cho người Việt (mục tiêu 5.5–6.0). Chạy hoàn toàn tĩnh trên GitHub Pages: **không backend, không API key, không LLM, không đăng nhập**. Tiến độ lưu trong trình duyệt (LocalStorage), có xuất/nhập JSON.

**Có gì:** Dashboard đếm ngược + nhiệm vụ hôm nay · Lộ trình 6 ngày tự điều chỉnh · Kiểm tra đầu vào · Listening (luyện tập / thi thử phát 1 lần) · Reading (2 cột, tô sáng, đánh dấu, timer, giải thích kèm bằng chứng) · Writing (phân tích đề, dàn ý, bài mẫu band 6, checklist, nút sao chép prompt chấm bài sang AI) · Speaking (ghi âm, cue card 1′/2′, câu mẫu, checklist) · Từ vựng (211 mục có nghĩa tiếng Việt, flashcard, trắc nghiệm, phát âm) · Ngữ pháp (25 chủ điểm, 173 câu) · Sổ lỗi sai + luyện lại · Thi thử đủ 4 kỹ năng với quy đổi band ước lượng và Overall làm tròn đúng quy tắc.

Học liệu: xem [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md). Tình trạng & kết quả test: [docs/STATUS.md](docs/STATUS.md).

**Nội dung v1.1:** lời giải tiếng Việt (do AI hỗ trợ) cho một phần câu Reading/Listening — mức phủ thật nằm ở [docs/LOCALIZATION_REPORT.md](docs/LOCALIZATION_REPORT.md); audio MP3 tổng hợp bằng Kokoro-82M cho các part đã render ([docs/AUDIO_GENERATION.md](docs/AUDIO_GENERATION.md)), phần còn lại dùng giọng đọc trình duyệt; kiểm định ngữ nghĩa và giới hạn: [docs/CONTENT_QUALITY_REPORT.md](docs/CONTENT_QUALITY_REPORT.md). Audio tổng hợp **không phải bản thu IELTS chính thức**.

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
npm run e2e:production # tự mở server ở /ielts-sprint/, kiểm tra offline + audio + TTS mô phỏng
```

Dữ liệu đã được import sẵn trong `public/data/` và `public/audio/`, nên không cần chạy lại import. Muốn import lại từ nguồn (commit đã pin trong `docs/DATA_SOURCES.md`):

```bash
git clone https://github.com/Luxshan2000/ielts-prep ../ielts-prep
git clone https://github.com/LuchoBazz/ielts-ai-dataset ../ielts-ai-dataset
# Bắt buộc checkout đúng commit đã pin trong docs/DATA_SOURCES.md
npm run import-data      # cần ffmpeg/ffprobe để đo và nén audio
```

## Deploy lên GitHub Pages (miễn phí)

1. Tạo repository mới trên GitHub (public, hoặc private nếu tài khoản có Pages cho private), đẩy toàn bộ thư mục này lên nhánh `main`:
   ```bash
   git init && git add . && git commit -m "IELTS Sprint 5.5"
   git branch -M main
   git remote add origin https://github.com/<user>/<repo>.git
   git push -u origin main
   ```
2. Trên GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Workflow `.github/workflows/deploy.yml` dùng `npm ci`, chạy lint, typecheck, unit/dataset và Vite build; job `quality` tải đúng artifact đó để chạy E2E và kiểm tra subpath/offline. Chỉ deploy khi **cả build và quality thành công**, trên nhánh `main`. Pull request chỉ kiểm tra, không deploy. Xem tiến trình ở tab **Actions**.
4. Website ở `https://<user>.github.io/<repo>/`.

Ghi chú:
- `vite.config.ts` dùng `base: './'` và router dạng hash (`#/reading`), nên **không cần sửa base theo tên repo** và tải lại trang ở bất kỳ URL nào cũng không bị 404.
- Job `quality` **bắt buộc thành công trước deploy**; ảnh chụp màn hình E2E nằm trong artifact `e2e-screenshots`.
- `package-lock.json` đã có và đã chạy `npm ci` thực tế. Dùng Node 22 như CI để tái hiện môi trường.
- Build Vite tạo service worker theo phiên bản: lưu toàn bộ dữ liệu, hình và MP3 để dùng ngoại tuyến sau khi lần tải đầu hoàn tất. Cần HTTPS hoặc localhost. Giọng đọc trình duyệt chỉ hoạt động offline nếu máy có giọng English cục bộ; tài liệu chính thức bên ngoài vẫn cần mạng. Bản cập nhật được kích hoạt sau khi đóng các tab bản cũ.
- Ghi âm Speaking cần HTTPS (GitHub Pages có sẵn) và quyền micro.

## Cấu trúc

```
src/
  lib/          schema (zod), scoring, bands, storage, progress (sổ lỗi, điểm yếu), plan, speech, timer, router
  components/   Layout, Questions, Passage (tô sáng), Chart, Recorder, ui
  content/      hướng dẫn Writing (nguyên bản, tiếng Việt)
  pages/        Home, Listening, Reading, Writing, Speaking, Vocab, Grammar, Mistakes, Setup (onboarding, cài đặt, kiểm tra đầu vào, thi thử)
scripts/
  import-data.ts      import + validate + normalize 2 nguồn → public/data
  content/            nghĩa tiếng Việt từ vựng, tóm tắt ngữ pháp (nguyên bản)
  local/              build/typecheck offline (chỉ dùng khi không cài được npm package)
tests/          unit + dataset tests        e2e/run.mjs   Playwright E2E
public/data     JSON học liệu đã validate   public/audio  MP3 (CC BY 4.0)
```

## Giấy phép

- Mã nguồn: MIT.
- Học liệu BandReady: CC0-1.0. Listening MP3 + câu hỏi từ IELTS AI Dataset: CC BY 4.0 (ghi công trong website và `docs/DATA_SOURCES.md`). Nội dung viết riêng (nghĩa tiếng Việt, hướng dẫn): CC0-1.0.
- IELTS là nhãn hiệu của British Council, IDP: IELTS Australia và Cambridge University Press & Assessment. Dự án độc lập, không liên kết với các đơn vị này. Mọi band hiển thị là **ước lượng**.

Production review, lỗi đã sửa và giới hạn kiểm chứng: [docs/REVIEW_REPORT.md](docs/REVIEW_REPORT.md).
