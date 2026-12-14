"""Part 1: cắt ảnh biển báo cho từng câu và lấy text lựa chọn (câu có text layer).

Chạy: python tools/p1_extract.py  -> ghi images/p1/qN.png và work/p1_auto.json
"""
import json, re, sys, pathlib
import pymupdf

ROOT = pathlib.Path(__file__).resolve().parent.parent
PDF = ROOT / "Reading" / "READING PART 1.pdf"
OUT_IMG = ROOT / "images" / "p1"
OUT_IMG.mkdir(parents=True, exist_ok=True)

doc = pymupdf.open(PDF)

# Gom ảnh nhúng theo trang, sắp theo toạ độ y
pages = []
for pno, page in enumerate(doc):
    infos = sorted(page.get_image_info(xrefs=True), key=lambda x: x["bbox"][1])
    pages.append([pymupdf.Rect(x["bbox"]) for x in infos])

# Gán câu -> (trang, rect ảnh). Đề gốc: q39 và q40 nằm chung một ảnh (trang 8).
assign = {}
q = 1
for pno, rects in enumerate(pages):
    for r in rects:
        if pno == 7 and abs(r.y0 - 106) < 3:  # ảnh chứa cả câu 39 và 40
            assign[39] = (pno, pymupdf.Rect(r.x0, r.y0, r.x1, 196))
            assign[40] = (pno, pymupdf.Rect(r.x0, 196, r.x1, r.y1))
            q = 41
            continue
        assign[q] = (pno, r)
        q += 1
assert q == 90, q
# File gốc in câu 11 TRƯỚC câu 10 -> đổi lại theo số câu thật
assign[10], assign[11] = assign[11], assign[10]

# Câu 36-60: ảnh chứa cả biển báo (trái) lẫn lựa chọn (phải) -> chỉ giữ phần biển báo.
# Vị trí cắt (toạ độ trang, pt) xác định bằng cách xem từng ảnh.
SIGN_RIGHT = {
    36: 290, 37: 200, 38: 278, 39: 288, 40: 285, 41: 290, 42: 230, 43: 300,
    44: 285, 45: 300, 46: 290, 47: 285, 48: 290, 49: 275, 50: 295, 51: 285,
    52: 290, 53: 290, 54: 300, 55: 300, 56: 315, 57: 335, 58: 300, 59: 325, 60: 295,
}

def save(qn, pno, rect):
    page = doc[pno]
    pix = page.get_pixmap(clip=rect, dpi=200)
    pix.save(OUT_IMG / f"q{qn}.png")

for qn, (pno, r) in assign.items():
    rect = pymupdf.Rect(r)
    if qn in SIGN_RIGHT:
        rect.x1 = SIGN_RIGHT[qn]
    save(qn, pno, rect)

# ---- text lựa chọn cho các câu có text layer ----
def text_in(pno, rect):
    return doc[pno].get_text("text", clip=rect, sort=True)

def band(qn):
    pno, r = assign[qn]
    rects = pages[pno]
    # vùng dọc: từ đỉnh ảnh hiện tại tới đỉnh ảnh kế tiếp trên cùng trang
    nexts = [x.y0 for x in rects if x.y0 > r.y0 + 5]
    y1 = min(nexts) if nexts else doc[pno].rect.y1 - 30
    return pno, r, r.y0 - 3, y1 - 1

auto = {}
for qn in list(range(1, 36)) + list(range(61, 90)):
    pno, r, y0, y1 = band(qn)
    if qn <= 35 or qn >= 80:
        col = pymupdf.Rect(30, y0, min(r.x0, 360) - 2, y1)
    else:  # 61-79: lựa chọn ở cột phải
        col = pymupdf.Rect(r.x1 + 2, y0, 612, y1)
        if 61 <= qn <= 71:
            col.x0 = 288
    auto[qn] = text_in(pno, col)

(ROOT / "work").mkdir(exist_ok=True)
(ROOT / "work" / "p1_auto.json").write_text(json.dumps(auto, ensure_ascii=False, indent=1), encoding="utf-8")
print("ok", len(assign), "images")
(ROOT / "work" / "p1_assign.json").write_text(json.dumps({k: [p, list(r)] for k, (p, r) in assign.items()}), encoding="utf-8")
