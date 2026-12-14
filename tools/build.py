"""Trích xuất toàn bộ đề Reading B1 + đáp án -> data/questions.json

Chạy (từ thư mục gốc dự án):
    python tools/p1_extract.py     # cắt ảnh Part 1 + lấy text lựa chọn
    python tools/build.py          # dựng data/questions.json + in báo cáo kiểm tra
"""
import json, re, subprocess, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from manual_p1 import P1_MANUAL, P1_TEXT_FIX
from manual_p5 import P5_OPTIONS, P5_16_TITLE, P5_16_TEXT, P5_EXAMPLE_WORD

WORK = ROOT / "work"
WORK.mkdir(exist_ok=True)
REPORT = []          # các vấn đề cần xem tay


def note(msg):
    REPORT.append(msg)


def pdftext(path):
    out = subprocess.run(["pdftotext", "-enc", "UTF-8", "-layout", str(path), "-"],
                         capture_output=True, check=True).stdout.decode("utf-8")
    out = out.replace("\r", "").replace("\f", "\n").replace("\uf0b7", "")
    for a, b in {"ﬀ": "ff", "ﬁ": "fi", "ﬂ": "fl", "ﬃ": "ffi", " ": " ", " ": " ", " ": " "}.items():
        out = out.replace(a, b)
    return out.split("\n")


def clean(s):
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"(\w)- (\w)", r"\1-\2", s)
    s = re.sub(r"\s+([,.;:!?])(?=\s|$)", r"\1", s)
    return s


PAGE_NO = re.compile(r"^\s*\d{1,2}\s*$")


def drop_page_numbers(lines):
    return [l for l in lines if not PAGE_NO.match(l)]


def paragraphs(lines):
    """Ghép các dòng (layout) thành đoạn văn.
    Hết đoạn khi: dòng ngắn; dòng sau thụt lề đầu dòng; hoặc dòng sau là tiêu đề mục ngắn."""
    from collections import Counter
    ls = [l.rstrip() for l in lines if l.strip()]
    if not ls:
        return []
    width = max(len(re.sub(r"\s+", " ", l.strip())) for l in ls)
    ind = lambda l: len(l) - len(l.lstrip())
    base = Counter(ind(l) for l in ls).most_common(1)[0][0]
    is_head = lambda t: (len(t) < 45 and not re.search(r"[.!?,;:’'\"”)]$", t) and t[:1].isupper()) or \
        (len(t) < 30 and t.endswith(","))
    paras, cur = [], []
    for i, l in enumerate(ls):
        t = l.strip()
        if cur and (ind(l) >= base + 3 or re.match(r"Day \d", t) or (is_head(t) and re.search(r"[.!?\"”’]$", cur[-1]))):
            paras.append(clean(" ".join(cur)))
            cur = []
        cur.append(t)
        if len(re.sub(r"\s+", " ", t)) < 0.78 * width or is_head(t):
            paras.append(clean(" ".join(cur)))
            cur = []
    if cur:
        paras.append(clean(" ".join(cur)))
    paras = [re.sub(r"(\w)- (\w)", r"\1-\2", p) for p in paras]
    return paras


def split_options(text, letters="ABCD"):
    """Tách 'A. x B. y C. z D. w' theo chữ cái (không theo vị trí); chịu được sai thứ tự cột."""
    raw = text
    text = " " + clean(text) + " "
    strict = re.compile(r"(?:(?<=\s)|(?<=^))\(?([%s])\s?[.):]\s*" % letters)
    loose = re.compile(r"(?<=\s)([%s])\s+(?=\S)" % letters)
    found = {}
    for m in strict.finditer(text):
        found.setdefault(m.group(1), (m.start(), m.end()))
    missing = [L for L in letters if L not in found]
    if missing:
        for m in re.finditer(r"(?:^|\n)\s*([%s])(?:\s+|(?=[A-Z][a-z]))" % letters, raw):
            L = m.group(1)
            if L in missing and L not in found:
                # đổi vị trí trong raw -> vị trí trong text đã clean
                before = clean(raw[:m.start(1)])
                pos = len(before) + 2 if before else 1
                if text[pos:pos + 1] == L:
                    found[L] = (pos, pos + 1 + (len(text[pos + 1:]) - len(text[pos + 1:].lstrip())))
        missing = [L for L in letters if L not in found]
        for m in loose.finditer(text):
            L = m.group(1)
            if L in missing and L not in found:
                found[L] = (m.start(), m.end())
    if "A" not in found and len(found) == len(letters) - 1:
        # thiếu chữ "A." ở đầu dòng -> phần trước B là đáp án A
        found["A"] = (0, 0)
    order = sorted(found.items(), key=lambda kv: kv[1][0])
    opts = {}
    for i, (L, (s, e)) in enumerate(order):
        end = order[i + 1][1][0] if i + 1 < len(order) else len(text)
        opts[L] = clean(text[e:end])
    prefix = clean(text[:order[0][1][0]]) if order else clean(text)
    return prefix, opts


# ---------------------------------------------------------------- đáp án
def parse_answers():
    lines = pdftext(ROOT / "Đáp án reading.pdf")
    txt = "\n".join(lines)
    ans = {1: {}, 2: {}, 3: {}, 4: {}, 5: {}}
    sec = {}
    idx = [m.start() for m in re.finditer(r"PART [1-5]", txt)] + [len(txt)]
    for i in range(5):
        sec[i + 1] = txt[idx[i]:idx[i + 1]]
    for n, L in re.findall(r"\b(\d{1,2})\s+([ABC])\b", sec[1]):
        ans[1][int(n)] = L
    for part, letters in ((2, "A-H"), (4, "A-D"), (5, "A-D")):
        for line in sec[part].split("\n")[1:]:
            m = re.match(r"^\s*(?:Đề\s*)?(\d{1,2})\s+((?:[%s]\s*)+)$" % letters, line)
            if m:
                ans[part][int(m.group(1))] = m.group(2).split()
    # Part 3: khi trích text, dòng đầu không có nhãn = Đề 1 và nhãn các dòng sau bị lệch 1
    # (dòng "1" là Đề 2 ... dòng "22" là Đề 23; dòng "23" trống). Đề 24, 25 đúng nhãn.
    rows = []
    for line in sec[3].split("\n")[1:]:
        cells = line.replace("Đề", "").split()
        if not cells:
            continue
        tf = [c for c in cells if c in ("T", "F")]
        lab = cells[0] if cells[0].isdigit() else None
        if len(tf) == 10:
            rows.append((lab, tf))
    for lab, tf in rows:
        de = 1 if lab is None else (int(lab) + 1 if int(lab) <= 22 else int(lab))
        ans[3][de] = tf
    return ans


# ---------------------------------------------------------------- Part 1
def build_p1(ans):
    auto = json.loads((WORK / "p1_auto.json").read_text(encoding="utf-8"))
    qs = []
    slot_of = {q: q for q in range(1, 90)}
    img_dir = ROOT / "images" / "p1"
    for q in range(1, 90):
        slot = slot_of[q]
        if q in P1_MANUAL:
            prompt, a, b, c = P1_MANUAL[q]
            opts = {"A": a, "B": b, "C": c}
        else:
            raw = auto[str(slot)]
            lines = [l for l in raw.split("\n") if l.strip()]
            # bỏ dòng rác (số câu, ký tự lạc)
            lines = [l for l in lines if not re.fullmatch(r"\s*(\d{1,2}\.?|Q|p|5\.|y\s+gg.*)\s*", l)]
            text = "\n".join(lines)
            text = re.sub(r"^\s*\d{1,2}\.?\s+(?=\D)", "", text)  # "2. This film is"
            text = re.sub(r"(?m)^\s*A(?=[A-Z][a-z])", "A ", text)  # "ATim"
            prompt, opts = split_options(text, "ABC")
            prompt = prompt or None
        fix = P1_TEXT_FIX.get(q, {})
        for k, v in fix.items():
            if k == "prompt":
                prompt = v
            else:
                opts[k] = v
        opts = {k: re.sub(r"\s*\.$", ".", v) for k, v in opts.items()}
        qs.append({
            "id": f"p1-q{q}", "part": 1, "de": (q - 1) // 5 + 1, "number": q,
            "passage_id": None, "prompt": prompt,
            "image": f"images/p1/q{q}.png", "options": opts,
            "answer": ans[1].get(q), "answer_note": None,
        })
    note("P1 câu 10 và 11: file gốc in câu 11 trước câu 10 — đã sắp lại theo số câu (ảnh pizza thuộc câu 11).")
    note("P1 câu 29: lựa chọn B trong file gốc bị dán lẫn câu của C ('To become a member... Saturday') — đã bỏ phần lặp, giữ 'You don't need to pay for several sessions in advance at this club.' (đáp án B, khớp biển báo 'Fees: weekly or monthly').")
    note("P1 câu 12: đề gốc in câu hỏi 'What is Mrs Jones asking students to do?' (lặp của câu 7) dù lựa chọn nói về Mrs Walsh — đã bỏ câu hỏi đó.")
    return qs


# ---------------------------------------------------------------- tách đề
def split_tests(lines, header_re, expected_count):
    """Tách theo tiêu đề đề; chỉ nhận tiêu đề có số = số đề mong đợi tiếp theo."""
    tests, cur, want = {}, None, 1
    for l in lines:
        m = re.match(header_re, l)
        if m and int(m.group(1)) == want:
            cur = want
            tests[cur] = {"header": l.strip(), "lines": []}
            want += 1
            continue
        if cur is not None:
            tests[cur]["lines"].append(l)
    if len(tests) != expected_count:
        note(f"Tách đề: tìm thấy {len(tests)}/{expected_count}")
    return tests


# ---------------------------------------------------------------- Part 2
P2_NAMES = {  # tên ngắn của địa điểm khi tên dính liền với mô tả
    1: ["Silver Sands", "Minton Strand", "Holly Bay", "South Beach", "Bar Mouth Beach"],
    4: ["Geographical", "Planet Zoom", "Geo watch", "Worldwide", "Go world"],
    5: ["Stafford's", "Davidson's", "Barton's", "Ford and Madecroft's", "Hallwick's"],
    8: ["Clarendon House", "Jeremy's Guesthouse", "The Greenway Hotel", "The Four Seasons Hotel", "The Sunrise Hotel"],
    9: ["Kadia", "Drummore", "Noien", "Polatika", "Haristor", "Lotten", "Foforon", "Quinter"],
    10: ["Mill Lane", "Sea Path", "Cutters Way", "Paddock Way", "Hurdles", "Neverland", "Overhill", "Gold-Diggers End"],
    11: ["The White Horse Inn", "The Silver Palace Chinese Restaurant", "Dandelions", "The Tiny Tea Room",
         "King's Restaurant", "Bernini's", "The Tower Coffee Bar", "Gordon's"],
    12: ["Ashton", "Hensham-on-Sea", "Brightsea", "Whitecliff", "Northgate", "Derringham", "Alton Sands", "Kingsbridge"],
    13: ["The Harbourside Development", "The Australian Wildlife Park", "The Australian Museum", "The Opera House",
         "The State Library", "The Rocks", "The Powerhouse Museum", "Taronga Zoo"],
}
P2_TEXT_FIX = [  # (đề, chữ cái, chuỗi cũ, chuỗi mới) - xoá chữ lạc trong file gốc
    (5, "D", " A Hall wick's", ""),
    (5, "D", "Ford and Made croft's the", "The"),
    (5, "E", "Hall wick's People often visit Hall wick's", "People often visit Hallwick's"),
    (8, "D", "railway F station", "railway station"),
    (5, "A", "Stafford's this store", "This store"),
    (5, "C", "Barton has been", "Barton's has been"),
    (5, "B", "jeweler.", "jewellery."),
    (11, "G", "middav", "midday"),
    (14, "A", "ourdoor", "outdoor"),
    (14, "E", "coac h", "coach"),
    (6, "C", "w ith", "with"),
    (3, "B", "after you 've", "after you've [...]"),
    (13, "C", "bookshop. selling", "bookshop selling"),
]


def build_p2(ans):
    lines = drop_page_numbers(pdftext(ROOT / "Reading" / "READING PART 2.pdf"))
    tests = split_tests(lines, r"^\s*(?:(?:Đề|ĐỀ)\s*)?\(?(\d{1,2})\)?\s*(?:[-–]\s*Part 2|\s|$)", 14)
    qs, passages = [], {}
    for de, t in tests.items():
        L = t["lines"]
        header_rest = re.sub(r"^\s*((Đề|ĐỀ)\s*)?\(?\d{1,2}\)?\s*([-–]\s*Part 2\s*-\s*Questions 1-5)?", "", t["header"]).strip()
        # vị trí người 1..5
        pos, want = {}, 1
        for i, l in enumerate(L):
            if want <= 5 and re.match(r"^\s*%d\.\s+\S" % want, l):
                pos[want] = i
                want += 1
        instr = clean(header_rest + " " + " ".join(L[:pos[1]]))
        # vị trí các lựa chọn A..H (tuần tự)
        opos, letter = {}, "A"
        start = pos[5] + 1
        for i in range(start, len(L)):
            if re.match(r"^\s*\(?%s\)?\.?\s+\S" % letter, L[i]) or re.match(r"^\s*\(?%s\)?\.?\s*$" % letter, L[i]):
                opos[letter] = i
                letter = chr(ord(letter) + 1)
        letters = list(opos)
        # đoạn của người 5 kết thúc ở dòng tiêu đề danh sách (thụt lề sâu) hoặc ở lựa chọn A
        end5 = opos["A"]
        list_title = None
        for i in range(pos[5] + 1, opos["A"]):
            if L[i].strip() and len(L[i]) - len(L[i].lstrip()) >= 15 and L[i].strip().upper() == L[i].strip() or \
               (L[i].strip() and len(L[i]) - len(L[i].lstrip()) >= 25):
                end5 = i
                list_title = L[i].strip()
                break
        people = []
        for k in range(1, 6):
            a = pos[k]
            b = pos[k + 1] if k < 5 else end5
            txt = clean(" ".join(L[a:b]))
            people.append(re.sub(r"^%d\.\s*" % k, "", txt))
        options = {}
        for j, Lt in enumerate(letters):
            a = opos[Lt]
            b = opos[letters[j + 1]] if j + 1 < len(letters) else len(L)
            first = L[a].strip()
            body_lines = L[a + 1:b]
            first = re.sub(r"^\(?%s\)?\.?\s*" % Lt, "", first)
            names = P2_NAMES.get(de)
            if names:
                name = names[j]
                desc = clean(first + " " + " ".join(body_lines))
            else:
                # tên nằm riêng một dòng
                if len(first) <= 45:
                    name, desc = first, clean(" ".join(body_lines))
                else:  # (7) E: "The Retreat The Retreat offers..."
                    m = re.match(r"^(The \w+)\s+(.*)$", first)
                    if not m:
                        print("P2 cần tên:", de, Lt, first[:60]); m = re.match(r"^(\S+\s+\S+)\s+(.*)$", first)
                    name, desc = m.group(1), clean(m.group(2) + " " + " ".join(body_lines))
            options[Lt] = {"name": clean(name), "text": desc}
        for o in options.values():
            o["text"] = o["text"].replace("’", "'")
            o["name"] = o["name"].replace("’", "'")
        people = [x.replace("’", "'") for x in people]
        for (d, Lt, old, new) in P2_TEXT_FIX:
            if d == de and old and Lt in options:
                options[Lt]["text"] = options[Lt]["text"].replace(old, new).strip()
        for Lt in options:
            o = options[Lt]
            nm = o["name"]
            # bỏ tên lặp ở đầu mô tả
            # bỏ tên lặp ở đầu mô tả nếu tên chỉ là nhãn (sau đó là câu mới viết hoa)
            m = re.match(r"^" + re.escape(nm) + r"[\s.:-]+(?=[A-Z])", o["text"], flags=re.I)
            if m:
                o["text"] = o["text"][m.end():].strip()
        pid = f"p2-d{de}"
        passages[pid] = {"id": pid, "part": 2, "de": de, "title": list_title, "instructions": instr,
                         "options": options, "paragraphs": None, "image": None, "note": None}
        a5 = ans[2].get(de, [])
        for k in range(5):
            qs.append({"id": f"p2-d{de}-q{k+1}", "part": 2, "de": de, "number": k + 1, "passage_id": pid,
                       "prompt": people[k], "image": None,
                       "options": {Lt: options[Lt]["name"] for Lt in letters},
                       "answer": a5[k] if k < len(a5) else None, "answer_note": None})
        if de in (2, 3) and len(letters) == 5:
            note(f"P2 đề {de}: đề bài ghi 'eight' nhưng chỉ có 5 lựa chọn A–E (giữ nguyên).")
    note("P2 đề 3 lựa chọn B (Constanz): câu cuối bị cắt trong file gốc ('...after you've').")
    return qs, passages


# ---------------------------------------------------------------- Part 3
def build_p3(ans):
    lines = drop_page_numbers(pdftext(ROOT / "Reading" / "READING PART 3.pdf"))
    tests = split_tests(lines, r"^\s*(?:Đề\s*0?)?\(?(\d{1,2})\)?(?:\s|$)", 25)
    qs, passages = [], {}
    for de, t in tests.items():
        L = [l for l in t["lines"] if l.strip() != "(1)"]
        pos, want = {}, 1
        for i, l in enumerate(L):
            if want <= 10 and re.match(r"^\s*%d\s*[.)]?\s+\S" % want, l):
                pos[want] = i
                want += 1
        if want != 11:
            note(f"P3 đề {de}: chỉ tìm thấy {want-1} câu")
            continue
        header_rest = re.sub(r"^\s*(Đề\s*\d+\s*-\s*Part 3\s*-\s*Questions 1-10|\(\d+\))", "", t["header"]).strip()
        instr = clean(header_rest + " " + " ".join(L[:pos[1]]))
        # câu 10 kết thúc ở dòng trống đầu tiên hoặc dòng tiêu đề thụt lề sâu
        i = pos[10] + 1
        while i < len(L) and L[i].strip() and len(L[i]) - len(L[i].lstrip()) < 15 and L[i].strip()[:1].islower():
            i += 1
        stmts = []
        for k in range(1, 11):
            a = pos[k]
            b = pos[k + 1] if k < 10 else i
            st = re.sub(r"^%d\s*[.)]?\s*" % k, "", clean(" ".join(L[a:b])))
            stmts.append(re.sub(r"\s+[TF]$", "", st))
        rest = L[i:]
        # tiêu đề = các dòng không trống đầu tiên thụt lề sâu
        title_lines = []
        j = 0
        while j < len(rest) and (not rest[j].strip() or len(rest[j]) - len(rest[j].lstrip()) >= 15):
            if rest[j].strip():
                title_lines.append(rest[j].strip())
            j += 1
            if len(title_lines) >= 3:
                break
        title = clean(" · ".join(title_lines)) or None
        paras = paragraphs(rest[j:])
        pid = f"p3-d{de}"
        passages[pid] = {"id": pid, "part": 3, "de": de, "title": title, "instructions": instr,
                         "paragraphs": paras, "image": None, "note": None}
        tf = ans[3].get(de)
        for k in range(10):
            qs.append({"id": f"p3-d{de}-q{k+1}", "part": 3, "de": de, "number": k + 1, "passage_id": pid,
                       "prompt": stmts[k], "image": None, "options": {"T": "True", "F": "False"},
                       "answer": tf[k] if tf else None, "answer_note": None})
    return qs, passages


# ---------------------------------------------------------------- Part 4
P4_SELF = {21: "DACBC", 22: "DACAD", 23: "CCBDD"}


def build_p4(ans):
    lines = drop_page_numbers(pdftext(ROOT / "Reading" / "READING PART 4.pdf"))
    tests = split_tests(lines, r"^\s*(?:Test\s+)?(\d{1,2})\)?(?:\s*-\s*Part 4|\s|$)", 23)
    qs, passages = [], {}
    for de, t in tests.items():
        L = t["lines"]
        base = 20 if de == 21 else 0
        pos, want = {}, 1
        for i, l in enumerate(L):
            if want > 5:
                break
            n = want + base
            pat = r"^\s*(%d)\s*[.):]?\s+\S" % n
            if want == 5 and de in (12, 15):
                pat = r"^\s*(15|5)\s*[.):]?\s+\S"  # đề gốc in nhầm "15"
            if re.match(pat, l):
                pos[want] = i
                want += 1
        if want != 6:
            note(f"P4 đề {de}: chỉ tìm thấy {want-1} câu")
            continue
        header_rest = re.sub(r"^\s*(Test\s+\d+\s*-\s*Part 4\s*-\s*Questions 1-5|\d+\)\s*(Part 4)?)", "", t["header"]).strip()
        pre = L[:pos[1]]
        # tiêu đề: dòng thụt lề sâu đầu tiên
        title = header_rest or None
        body = []
        for l in pre:
            if title is None and l.strip() and len(l) - len(l.lstrip()) >= 20:
                title = l.strip()
                continue
            if title and l.strip() == title:
                continue
            body.append(l)
        paras = paragraphs(body)
        items = []
        for k in range(1, 6):
            a = pos[k]
            b = pos[k + 1] if k < 5 else len(L)
            chunk = L[a:b]
            text = "\n".join(chunk)
            text = re.sub(r"^\s*\d{1,2}\s*[.):]?\s*", "", text)
            # câu hỏi = phần trước "A"
            prompt, opts = split_options(text)
            items.append((prompt, opts))
        pid = f"p4-d{de}"
        pnote = None
        passages[pid] = {"id": pid, "part": 4, "de": de, "title": title, "instructions": None,
                         "paragraphs": paras, "image": None, "note": pnote}
        key = ans[4].get(de) or (list(P4_SELF[de]) if de in P4_SELF else None)
        for k, (prompt, opts) in enumerate(items):
            qs.append({"id": f"p4-d{de}-q{k+1}", "part": 4, "de": de, "number": k + 1, "passage_id": pid,
                       "prompt": prompt, "image": None, "options": opts,
                       "answer": key[k] if key else None,
                       "answer_note": "Đáp án tự giải (không có trong file đáp án)" if de in P4_SELF else None})
    return qs, passages


# ---------------------------------------------------------------- Part 5
BLANK = re.compile(r"\(\s*(\d{1,2})\s*\)?\s*(?:[…\._]\s*)+")
STARTERS = set("The There In A It They She He We But So However When Then This If Many Some Most What Daniel Learning".split())


def build_p5(ans):
    lines = drop_page_numbers(pdftext(ROOT / "Reading" / "READING PART 5.pdf"))
    tests = split_tests(lines, r"^\s*\((\d{1,2})\)\s+Read the text", 19)
    qs, passages = [], {}
    for de, t in tests.items():
        L = t["lines"]
        n_q = 10 if de <= 17 else 6
        # dòng lựa chọn đầu tiên (đề có lựa chọn dạng text)
        opt_start = len(L)
        if de not in P5_OPTIONS:
            for i, l in enumerate(L):
                if re.match(r"^\s*\d{1,2}\s*\.?\s+(A\s*\.|\S+\s+B\s*\.)", l):
                    opt_start = i
                    break
        body = L[:opt_start]
        if de == 16:
            title, text = P5_16_TITLE, P5_16_TEXT
        else:
            title = None
            bl = []
            for l in body:
                if title is None and l.strip() and len(l) - len(l.lstrip()) >= 15 and not BLANK.search(l):
                    title = l.strip()
                    continue
                bl.append(l)
            paras = paragraphs(bl)
            text = "\n\n".join(paras)
            # chuẩn hoá chỗ trống -> {{k}} với k = 1..n theo thứ tự xuất hiện
            nums = [int(m.group(1)) for m in BLANK.finditer(text) if m.group(1) != "0"]
            mapping = {n: i + 1 for i, n in enumerate(nums)}

            def rep(m):
                n = int(m.group(1))
                run = m.group(0).rstrip()
                nxt = m.string[m.end():m.end() + 30]
                nw = re.match(r"\w+", nxt)
                end_sent = (run.endswith(".") and (not nxt.strip() or nxt.lstrip()[:1].isupper())) or \
                           (nw and nw.group(0) in STARTERS) or not nxt.strip()
                dot = "." if end_sent and n != 0 else ""
                if n == 0:
                    return "{{0:%s}} " % P5_EXAMPLE_WORD.get(de, "…")
                return "{{%d}}%s " % (mapping[n], dot)
            text = BLANK.sub(rep, text)
            text = re.sub(r"\}\} ([,.;:!?])", r"}}\1", text)
            text = re.sub(r"\}\} \.?\s*\.", "}}.", text)
            if de == 6:
                text = text.replace("{{6}} e much", "{{6}} be much").replace("{{9}}. Italian", "{{9}} Italian")
            text = re.sub(r" +", " ", text)
        # lựa chọn
        if de in P5_OPTIONS:
            opts_list = P5_OPTIONS[de]
        else:
            opts_list = []
            olines = [l for l in L[opt_start:] if l.strip()]
            cur = []
            for l in olines:
                if re.match(r"^\s*\d{1,2}\s*\.?\s", l) and cur:
                    opts_list.append(" ".join(cur)); cur = []
                cur.append(l)
            if cur:
                opts_list.append(" ".join(cur))
            parsed = []
            for raw in opts_list[:n_q]:
                raw = re.sub(r"^\s*\d{1,2}\s*\.?\s*", "", raw)
                raw = re.sub(r"\bB\s+\.\s*", "B. ", raw)  # "honest B   . dishonest"
                _, o = split_options(raw)
                parsed.append(o)
            opts_list = parsed
        pid = f"p5-d{de}"
        passages[pid] = {"id": pid, "part": 5, "de": de, "title": title, "instructions": None,
                         "text": text, "paragraphs": None, "image": None, "note": None}
        if de in (13, 15, 16, 17, 18, 19):
            passages[pid]["note"] = "Phần lựa chọn trong đề gốc là ảnh — đã gõ lại thành text."
        key = ans[5].get(de, [])
        found_blanks = sorted({int(x) for x in re.findall(r"\{\{(\d+)\}\}", text)})
        if found_blanks != list(range(1, n_q + 1)):
            note(f"P5 đề {de}: chỗ trống tìm thấy {found_blanks}")
        for k in range(n_q):
            o = opts_list[k] if k < len(opts_list) else {}
            qs.append({"id": f"p5-d{de}-q{k+1}", "part": 5, "de": de, "number": k + 1, "passage_id": pid,
                       "prompt": None, "image": None, "options": o,
                       "answer": key[k] if k < len(key) else None, "answer_note": None})
    return qs, passages


# ---------------------------------------------------------------- sửa tay sau cùng
def apply_fixes(qs, passages):
    Q = {q["id"]: q for q in qs}
    # Part 4 đề 19 câu 5: câu hỏi in nhầm về "tower"
    q = Q["p4-d19-q5"]
    q["prompt"] = "Which postcard would a guest at Greenwood write?"
    q["answer_note"] = "Đề gốc in nhầm câu hỏi về 'tower'; đã sửa theo 4 lựa chọn (bưu thiếp)."
    for L in "ABCD":
        q["options"][L] = q["options"][L].replace("Craigie Aitchison", "").strip()
        q["options"][L] = re.sub(r"^Dear Jane,\s*", "Dear Jane, ", q["options"][L])
    note("P4 đề 12 câu 5 và đề 15 câu 5 bị in '15' -> đã đổi thành câu 5.")
    note("P4 đề 2: câu 2 và câu 3 trùng nội dung (giữ nguyên như đề gốc).")
    note("P4 đề 21–23: không có trong file đáp án -> dùng đáp án tự giải, có gắn nhãn.")
    # Part 4 đề 20: kiểm tra bài đọc
    p = passages["p4-d20"]
    if p["paragraphs"]:
        note("P4 đề 20 (Craigie Aitchison): file PDF hiện tại CÓ bài đọc -> đã đưa vào, không cần ghi chú 'thiếu bài đọc'.")
    else:
        p["note"] = "Đề gốc thiếu bài đọc."


# ---------------------------------------------------------------- kiểm tra
EXPECT = {1: (1, 89), 2: (14, 5), 3: (25, 10), 4: (23, 5), 5: (19, None)}


def validate(qs):
    from collections import Counter
    cnt = Counter((q["part"], q["de"]) for q in qs)
    per_part = Counter(q["part"] for q in qs)
    print("Số câu theo Part:", dict(sorted(per_part.items())))
    exp_total = {1: 89, 2: 70, 3: 250, 4: 115, 5: 17 * 10 + 2 * 6}
    for p, n in exp_total.items():
        if per_part[p] != n:
            note(f"KIỂM TRA: Part {p} có {per_part[p]} câu, mong đợi {n}")
    bad = 0
    for q in qs:
        o = q["options"]
        need = {1: 3, 3: 2, 4: 4, 5: 4}.get(q["part"])
        problems = []
        if need and len(o) != need:
            problems.append(f"{len(o)} lựa chọn")
        if any(not v for v in o.values()):
            problems.append("lựa chọn rỗng")
        if q["answer"] not in o:
            problems.append(f"đáp án {q['answer']!r} không nằm trong lựa chọn")
        if q["part"] in (3, 4) and not q["prompt"]:
            problems.append("thiếu câu hỏi")
        if problems:
            bad += 1
            note(f"KIỂM TRA {q['id']}: " + "; ".join(problems) + f" | {o}")
    print("Câu lỗi:", bad)


def main():
    ans = parse_answers()
    qs, passages = [], {}
    qs += build_p1(ans)
    for fn in (build_p2, build_p3, build_p4, build_p5):
        q, p = fn(ans)
        qs += q
        passages.update(p)
    apply_fixes(qs, passages)
    validate(qs)
    tests = []
    seen = {}
    for q in qs:
        key = (q["part"], q["de"])
        if key not in seen:
            pid = q["passage_id"]
            seen[key] = {"part": q["part"], "de": q["de"], "passage_id": pid,
                         "title": passages[pid]["title"] if pid else None, "question_ids": []}
            tests.append(seen[key])
        seen[key]["question_ids"].append(q["id"])
    out = {"version": 1, "questions": qs, "passages": passages, "tests": tests}
    (ROOT / "data").mkdir(exist_ok=True)
    (ROOT / "data" / "questions.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    # bản JS để mở index.html bằng double-click (file:// không fetch được JSON)
    (ROOT / "data" / "questions.js").write_text("window.QUESTION_DATA = " + json.dumps(out, ensure_ascii=False) + ";\n",
                                               encoding="utf-8")
    (WORK / "report.txt").write_text("\n".join(REPORT), encoding="utf-8")
    print("\n".join(REPORT))


if __name__ == "__main__":
    main()
