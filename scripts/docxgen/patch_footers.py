#!/usr/bin/env python3
"""Post-process footers: add PAGE format switches (WPS compat) and strip empty pgNumType.
Roman footer identified by italics marker (<w:i/>) in its runs.
"""
import re, shutil, sys, zipfile, os

SRC = "/home/z/my-project/download/PageForge-Business-Plan-and-MVP-Report.docx"
TMP = SRC + ".tmp"

with zipfile.ZipFile(SRC, "r") as zin:
    names = zin.namelist()
    data = {n: zin.read(n) for n in names}

# 1) strip empty pgNumType from document.xml
doc = data["word/document.xml"].decode("utf-8")
doc2 = doc.replace("<w:pgNumType/>", "")
changed = doc2 != doc
print("pgNumType stripped:", changed)

# 1b) remove stray first TOC entry that lives inside the field-begin paragraph
# (add_toc_placeholders keeps the first entry in the begin/separate paragraph;
#  it renders without a page number and duplicates entry 1 in cached view)
m = re.search(r"<w:p>(?:(?!</w:p>).)*?TOC \\h \\o(?:(?!</w:p>).)*?</w:p>", doc2, re.S)
if m:
    para = m.group(0)
    para_fixed = re.sub(r"<w:hyperlink[^>]*>.*?</w:hyperlink>", "", para, flags=re.S)
    if para_fixed != para:
        doc2 = doc2.replace(para, para_fixed, 1)
        print("stray first TOC entry removed from field-begin paragraph")
else:
    print("field-begin paragraph not found for TOC stray fix")

data["word/document.xml"] = doc2.encode("utf-8")

# 2) patch footer instrText
for n in names:
    if re.match(r"word/footer\d+\.xml", n):
        xml = data[n].decode("utf-8")
        if "PAGE" not in xml:
            continue
        is_roman = "<w:i/>" in xml
        fmt = "ROMAN" if is_roman else "arabic"
        xml2 = re.sub(r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
                      r"\1 PAGE \\* " + fmt + r" \\* MERGEFORMAT \2", xml)
        if xml2 != xml:
            data[n] = xml2.encode("utf-8")
            print(f"patched {n}: PAGE \\* {fmt}")
        else:
            print(f"no PAGE instrText found in {n} (may use fldSimple)")

with zipfile.ZipFile(TMP, "w", zipfile.ZIP_DEFLATED) as zout:
    for n in names:
        zout.writestr(n, data[n])
shutil.move(TMP, SRC)
print("footers patched OK")
