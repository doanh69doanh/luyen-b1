# Luyện đề Reading B1

Web tĩnh để luyện 5 phần Reading B1 (HTML/CSS/JS thuần, không cần backend). Gồm 89 câu Part 1, 14 đề Part 2, 25 đề Part 3, 23 đề Part 4, 19 đề Part 5. Có chế độ Luyện tập, Thi thử và 14 Đề thi tổng hợp 35 câu (Đề N gồm Part 1 câu 5N−4 đến 5N và Part 2–5 của đề N, không trộn các đề với nhau).

## Cách mở

- **Cách nhanh nhất:** double-click `index.html`. Dữ liệu nằm trong `data/questions.js`, nên mở thẳng từ ổ đĩa vẫn chạy.
- **Hoặc chạy server local** (nên dùng nếu trình duyệt chặn file cục bộ):
  ```powershell
  python -m http.server 8765
  ```
  rồi mở <http://localhost:8765>.

Tiến độ (điểm cao nhất mỗi đề, lịch sử làm bài, bài đang làm dở) được lưu bằng `localStorage` của trình duyệt đang dùng.

## Deploy lên GitHub Pages

1. Tạo repo mới trên GitHub và đẩy các file sau lên: `index.html`, `css/`, `js/`, `data/`, `images/`. Không cần đẩy `Reading/`, `work/`, `tools/` hay file PDF.
2. Vào **Settings → Pages**, mục *Build and deployment* chọn **Deploy from a branch**, branch `main`, thư mục `/ (root)`, rồi bấm **Save**.
3. Khoảng 1 phút sau, web chạy ở địa chỉ `https://<tên-tài-khoản>.github.io/<tên-repo>/`.

## Sửa một câu sai

Dữ liệu web đọc từ **`data/questions.js`**. File này chứa đúng nội dung của `data/questions.json`, chỉ thêm `window.QUESTION_DATA = ` ở đầu.

**Cách 1: sửa tay (nhanh).** Mở `data/questions.json`, tìm theo id câu, ví dụ `"p4-d3-q2"` (Part 4, đề 3, câu 2) hoặc `"p1-q45"` (Part 1, câu 45):

```json
{ "id": "p4-d3-q2", "part": 4, "de": 3, "number": 2,
  "passage_id": "p4-d3", "prompt": "Câu hỏi…", "image": null,
  "options": {"A": "…", "B": "…", "C": "…", "D": "…"},
  "answer": "A", "answer_note": null }
```

- Sửa `prompt`, `options` hoặc `answer` (chữ cái gốc theo đề, không phải chữ cái đã xáo trên màn hình).
- Bài đọc nằm trong `"passages"` theo `passage_id` (`paragraphs` cho Part 3/4, `text` cho Part 5 với chỗ trống `{{1}}`, `{{2}}`…; Part 2 có `options` gồm `name` và `text` của từng địa điểm).
- Sửa xong, tạo lại `questions.js` từ `questions.json`:
  ```powershell
  python -c "import json;d=json.load(open('data/questions.json',encoding='utf-8'));open('data/questions.js','w',encoding='utf-8').write('window.QUESTION_DATA = '+json.dumps(d,ensure_ascii=False)+';\n')"
  ```

**Cách 2: sửa trong script (bền hơn).** Nếu muốn chạy lại trích xuất từ PDF mà không mất phần đã sửa, ghi phần sửa vào `tools/manual_p1.py` (Part 1), `tools/manual_p5.py` (Part 5) hoặc hàm `apply_fixes` / `P2_TEXT_FIX` trong `tools/build.py`, rồi chạy:

```powershell
python tools/p1_extract.py
```
```powershell
python tools/build.py
```

Lệnh `build.py` tạo lại cả `questions.json` lẫn `questions.js`, và in báo cáo kiểm tra (số câu, số lựa chọn, đáp án có nằm trong lựa chọn hay không). Cần `pdftotext` (Poppler) và `pymupdf`.

## Cấu trúc thư mục

| Đường dẫn | Nội dung |
|---|---|
| `index.html`, `css/`, `js/` | Giao diện web |
| `data/questions.json` / `.js` | Toàn bộ câu hỏi, bài đọc, đáp án |
| `images/p1/qN.png` | Ảnh biển báo/tin nhắn Part 1 |
| `tools/` | Script trích xuất từ PDF và phần gõ lại bằng tay |
| `screenshots/` | Ảnh chụp kiểm tra (laptop 1280px, điện thoại 390px) |
| `work/` | File trung gian, `work/report.txt` là báo cáo trích xuất |
