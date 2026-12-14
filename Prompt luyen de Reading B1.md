# Prompt cho Claude Code: Web luyện đề Reading B1

> Cách dùng: tạo một thư mục mới, chép vào đó `Reading.zip` (5 file PDF đề) và `Đáp_án_reading.pdf`, mở Claude Code trong thư mục đó rồi dán toàn bộ phần dưới đường kẻ.

---

Hãy xây cho tôi một **web luyện đề Reading B1 (tiếng Anh)** chạy tốt trên cả laptop và điện thoại, giao diện tiếng Việt.

## 1. Dữ liệu đầu vào (trong thư mục hiện tại)

- `Reading.zip` gồm 5 file: `READING PART 1.pdf` … `READING PART 5.pdf`.
- `Đáp_án_reading.pdf`: bảng đáp án cho cả 5 phần.

Số lượng theo đáp án:
| Phần | Dạng bài | Số lượng |
|---|---|---|
| Part 1 | Đọc biển báo/tin nhắn, chọn A/B/C | 89 câu (đánh số liên tục 1–89) |
| Part 2 | Ghép 5 người với địa điểm (A–E hoặc A–H) | 14 đề × 5 câu |
| Part 3 | Đúng/Sai | 25 đề × 10 câu |
| Part 4 | Đọc hiểu, chọn A/B/C/D | 20 đề × 5 câu (file đề có thêm đề 21–23 không có đáp án) |
| Part 5 | Điền từ vào đoạn văn, chọn A/B/C/D | 19 đề (đề 1–17 có 10 câu, đề 18–19 có 6 câu) |

## 2. Bước 1: trích xuất dữ liệu thành JSON

Viết script Python (dùng `pdftotext -layout`, `pdfplumber` hoặc `PyMuPDF`) để chuyển toàn bộ đề và đáp án thành `data/questions.json`. Sau đó **tự kiểm tra lại bằng mắt**: render từng trang PDF thành ảnh và đối chiếu.

**Bắt buộc giữ hình ảnh:**
- Part 1: mỗi câu có một biển báo/tin nhắn dạng ảnh. Câu 1–35 có lựa chọn dạng text nhưng biển báo là ảnh. **Câu 36–89 cả biển báo lẫn lựa chọn đều nằm trong ảnh.** Hãy cắt ảnh biển báo của từng câu ra file riêng (`images/p1/q36.png`…) bằng PyMuPDF (lấy ảnh nhúng hoặc crop theo vùng). Gõ lại các lựa chọn A/B/C thành text để làm được nút bấm; nếu không gõ được thì hiển thị ảnh kèm 3 nút A/B/C.
- Part 5: phần lựa chọn của **đề 13, 15, 16, 17, 18, 19** là ảnh, và **cả đoạn văn của đề 16** ("Birth of the Movies") cũng là ảnh. Hãy gõ lại thành text; nếu có chỗ không chắc thì giữ ảnh kèm theo.
- Câu nào có hình thì web phải hiện hình đó, tự co theo chiều rộng màn hình điện thoại và bấm vào thì phóng to.

**Các lỗi trong file gốc đã biết, cần xử lý:**
- Part 4: đề 12 câu 5 và đề 15 câu 5 bị in thành "15" thay vì "5".
- Part 4: đề 19 câu 5 bị in nhầm câu hỏi về "tower", nhưng 4 lựa chọn là bưu thiếp "Dear Jane…" về Greenwood Holiday Village. Hãy sửa câu hỏi thành "Which postcard would a guest at Greenwood write?" (đáp án C).
- Part 4: đề 21 (Being an older student) đánh số câu 21–25. Đề 21–23 không có trong file đáp án, hãy dùng đáp án này và gắn nhãn "đáp án tự giải": **Đề 21: D A C B C · Đề 22: D A C A D · Đề 23: C C B D D**.
- Part 4: đề 20 (Craigie Aitchison) bị thiếu đoạn văn trong file. Vẫn hiển thị câu hỏi, kèm ghi chú "đề gốc thiếu bài đọc".
- Part 4: đề 2 có câu 2 và câu 3 trùng nội dung; cứ giữ nguyên.
- Nhiều đề có các lựa chọn nằm trên cùng một dòng ("A. x   B. y   C. z   D. w"). Một số dòng còn sai thứ tự cột (ví dụ Part 5 đề 4 câu 4 in "A. down C. under B. in D. into"), hoặc thiếu chữ "A." ở đầu dòng (Part 5 đề 6 câu 9, đề 10 câu 6). Hãy tách theo chữ cái, đừng tách theo vị trí.
- Các tiêu đề đề không thống nhất ("Đề 01", "ĐỀ 03", "Đề (5)", "(14)", "Test 1", "11)"…).
- Part 2 đề 2 chỉ có 5 lựa chọn A–E, dù đề bài ghi tám.

**Kiểm tra tự động sau khi trích xuất:** đếm đủ số câu như bảng trên; mỗi câu có đủ số lựa chọn; chữ cái đáp án nằm trong các lựa chọn của câu đó. In ra báo cáo những câu lỗi để sửa tay.

Schema gợi ý cho mỗi câu:
```json
{ "id": "p4-d3-q2", "part": 4, "de": 3, "number": 2,
  "passage_id": "p4-d3", "prompt": "…", "image": null,
  "options": {"A": "…", "B": "…", "C": "…", "D": "…"},
  "answer": "A", "answer_note": null }
```
Đoạn văn (Part 2–5) lưu riêng theo `passage_id`, có thể kèm ảnh.

## 3. Bước 2: web luyện đề

**Công nghệ:** web tĩnh (HTML/CSS/JS thuần hoặc Vite + vanilla/React), không cần backend, mở được bằng cách double-click `index.html` hoặc deploy lên GitHub Pages. Lưu tiến độ bằng `localStorage`.

**Màn hình chính:**
- Chọn Part (1–5) → chọn đề (Part 1 chia thành các nhóm 5 câu: 1–5, 6–10, …).
- Có thêm nút **"Đề tổng hợp ngẫu nhiên"**: lấy 5 câu Part 1 + 1 đề Part 2 (5 câu) + 1 đề Part 3 (10 câu) + 1 đề Part 4 (5 câu) + 1 đề Part 5 (10 câu) = 35 câu, giống một bài thi thật.
- Hiện tiến độ: những đề đã làm, điểm cao nhất của từng đề.

**Hai chế độ (chọn trước khi bắt đầu):**

1. **Luyện tập:** bấm chọn đáp án thì hiện đúng/sai ngay. Đáp án đúng tô xanh, lựa chọn sai tô đỏ. Có nút "Câu tiếp".
2. **Thi thử:** chọn đáp án nhưng không hiện đúng/sai; được đổi đáp án và đi lại giữa các câu. Có bảng số câu để nhảy nhanh (câu đã làm tô màu). Có đồng hồ đếm giờ (tùy chọn bật/tắt). Chỉ khi bấm **"Nộp bài"** (có hộp xác nhận nếu còn câu bỏ trống) thì mới chấm điểm và hiện:
   - **Điểm trên thang 30** = số câu đúng / tổng số câu × 30, làm tròn đến 0,5 (ví dụ 28/35 câu → 24/30). Hiện cả số câu đúng.
   - Điểm từng Part.
   - Danh sách xem lại: mỗi câu hiện lựa chọn của tôi, đáp án đúng, có nút lọc "chỉ xem câu sai".

**Tùy chọn quan trọng:** nút **"Đảo thứ tự đáp án"**, bật mặc định. Khi bật thì thứ tự A/B/C/D của mỗi câu được xáo ngẫu nhiên (với Part 2 thì xáo danh sách địa điểm), để tôi nhớ nội dung đáp án chứ không nhớ chữ cái. Cũng có tùy chọn xáo thứ tự câu trong đề.

**Hiển thị theo dạng bài:**
- Part 1: ảnh biển báo ở trên, các lựa chọn ở dưới (laptop thì ảnh bên trái, lựa chọn bên phải).
- Part 2: danh sách 5 người, mỗi người có ô chọn địa điểm; bấm vào tên địa điểm thì xem mô tả của nơi đó.
- Part 3–5: trên laptop, bài đọc bên trái và câu hỏi bên phải, cuộn độc lập. Trên điện thoại, bài đọc nằm trong khung thu gọn/mở rộng được (hoặc tab "Bài đọc / Câu hỏi").
- Part 5: chỗ trống trong đoạn văn hiển thị số câu; khi chọn đáp án thì từ đó được điền vào chỗ trống.

**Giao diện:** chữ dễ đọc (tối thiểu 16px trên điện thoại), nút bấm to (≥ 44px), có chế độ sáng/tối, hỗ trợ tiếng Việt đầy đủ dấu. Trên điện thoại không được có thanh cuộn ngang.

## 4. Bàn giao

- Chạy thử local và chụp màn hình ở kích thước laptop (1280px) và điện thoại (390px) để kiểm tra.
- Viết `README.md` ngắn: cách mở, cách deploy lên GitHub Pages, cách sửa một câu sai trong `questions.json`.
- Báo lại cho tôi danh sách những câu phải sửa tay hoặc chưa chắc chắn.
