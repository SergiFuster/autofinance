"""Extract raw textual content from uploaded documents of various formats."""
from __future__ import annotations

import csv
import io
import os

SUPPORTED_EXTENSIONS = {".pdf", ".csv", ".xlsx", ".xls", ".md", ".txt", ".tsv"}


def extension_of(filename: str) -> str:
    return os.path.splitext(filename)[1].lower()


def is_supported(filename: str) -> bool:
    return extension_of(filename) in SUPPORTED_EXTENSIONS


def parse_document(path: str, filename: str) -> str:
    ext = extension_of(filename)
    if ext == ".pdf":
        return _parse_pdf(path)
    if ext in (".xlsx", ".xls"):
        return _parse_excel(path)
    if ext in (".csv", ".tsv"):
        return _parse_csv(path, delimiter="\t" if ext == ".tsv" else ",")
    # md, txt and anything else -> plain text
    return _parse_text(path)


def _parse_pdf(path: str) -> str:
    import pdfplumber

    chunks: list[str] = []
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            text = page.extract_text() or ""
            chunks.append(text)
            for table in page.extract_tables() or []:
                for row in table:
                    cells = [str(c) if c is not None else "" for c in row]
                    chunks.append(" | ".join(cells))
    return "\n".join(chunks).strip()


def _parse_excel(path: str) -> str:
    from openpyxl import load_workbook

    wb = load_workbook(path, read_only=True, data_only=True)
    out: list[str] = []
    for ws in wb.worksheets:
        out.append(f"# Hoja: {ws.title}")
        for row in ws.iter_rows(values_only=True):
            cells = [str(c) if c is not None else "" for c in row]
            if any(cells):
                out.append(" | ".join(cells))
    return "\n".join(out).strip()


def _parse_csv(path: str, delimiter: str = ",") -> str:
    out: list[str] = []
    with open(path, newline="", encoding="utf-8", errors="replace") as f:
        sample = f.read(4096)
        f.seek(0)
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
            delimiter = dialect.delimiter
        except csv.Error:
            pass
        reader = csv.reader(io.StringIO(f.read()), delimiter=delimiter)
        for row in reader:
            if any(cell.strip() for cell in row):
                out.append(" | ".join(row))
    return "\n".join(out).strip()


def _parse_text(path: str) -> str:
    with open(path, encoding="utf-8", errors="replace") as f:
        return f.read().strip()
