import fitz
doc = fitz.open(r"d:\poise\pois_projectt\pois project.pdf")
with open(r"d:\poise\pois_projectt\_pdf_text.txt", "w", encoding="utf-8") as f:
    for i, page in enumerate(doc):
        f.write(f"=== PAGE {i+1} ===\n")
        f.write(page.get_text())
        f.write("\n")
doc.close()
print("Done")
