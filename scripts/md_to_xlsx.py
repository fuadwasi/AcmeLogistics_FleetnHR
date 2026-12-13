"""Convert the Markdown business documents into Excel companions.

Every table becomes its own worksheet named after the nearest heading. A
"Document Info" sheet records the source, BMAD agent and status so the workbook
carries the same attribution as the Markdown file.

Usage: python scripts/md_to_xlsx.py input.md output.xlsx
"""
from __future__ import annotations

import re
import sys
from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

INVALID_SHEET = re.compile(r"[\[\]:*?/\\]")
AGENT_LINE = re.compile(r"^BMAD agent:\s*(.+?)\s*$", re.MULTILINE)


def clean_name(text: str, fallback: str) -> str:
    text = re.sub(r"[`#]", "", text).strip()
    text = INVALID_SHEET.sub(" ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return (text or fallback)[:31]


def unique_name(base: str, used: set[str]) -> str:
    name = base[:31]
    if name not in used:
        used.add(name)
        return name
    for n in range(2, 100):
        suffix = f" {n}"
        candidate = (base[: 31 - len(suffix)] + suffix).strip()
        if candidate not in used:
            used.add(candidate)
            return candidate
    raise RuntimeError("Too many duplicate sheet names")


def split_row(line: str) -> list[str]:
    cells = line.strip().strip("|").split("|")
    return [c.strip() for c in cells]


def is_separator(cells: list[str]) -> bool:
    return bool(cells) and all(re.fullmatch(r":?-{2,}:?", c) for c in cells)


def collect_tables(lines: list[str]) -> list[tuple[str, list[list[str]]]]:
    tables: list[tuple[str, list[list[str]]]] = []
    heading = "Table"
    in_fence = False
    current: list[list[str]] = []

    def flush() -> None:
        nonlocal current
        if len(current) >= 2:
            header = current[0]
            rows = current[1:]
            if header and not is_separator(header):
                tables.append((heading, [header] + rows))
        current = []

    for raw in lines:
        line = raw.rstrip("\n")
        if line.lstrip().startswith("```"):
            flush()
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        if line.startswith("#"):
            flush()
            heading = line.lstrip("#").strip()
            continue
        if line.strip().startswith("|") and line.strip().endswith("|"):
            cells = split_row(line)
            if is_separator(cells):
                continue
            current.append(cells)
            continue
        flush()
    flush()
    return tables


def read_metadata(text: str, md_path: Path) -> dict[str, str]:
    agent = "Unknown"
    match = AGENT_LINE.search(text)
    if match:
        agent = match.group(1).strip()
    status = "Draft"
    for line in text.splitlines()[:20]:
        if line.lower().startswith("**status:**"):
            status = line.split(":", 1)[1].strip().strip("*").strip()
            break
    titles = {
        "requirements": "Requirements and FRD",
        "brd": "BRD",
        "prd": "PRD",
        "srs": "SRS",
        "personas": "Personas",
        "epics": "Epics",
        "user-stories": "User Stories",
        "qa-checkpoints": "QA Checkpoints",
    }
    return {
        "Document": titles.get(md_path.stem, md_path.stem.replace("-", " ").title()),
        "Source": md_path.as_posix(),
        "BMAD agent": agent,
        "Status": status,
        "Generated": date.today().isoformat(),
    }


def add_info_sheet(wb: Workbook, metadata: dict[str, str]) -> None:
    ws = wb.create_sheet("Document Info")
    ws.append(["Field", "Value"])
    for key, value in metadata.items():
        ws.append([key, value])
    ws.append(["Attribution", f"BMAD agent: {metadata['BMAD agent']}"])
    header_fill = PatternFill("solid", fgColor="14532D")
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = Font(color="FFFFFF", bold=True)
    ws.column_dimensions["A"].width = 20
    ws.column_dimensions["B"].width = 80
    ws.freeze_panes = "A2"


def convert(md_path: Path, xlsx_path: Path) -> tuple[int, int, str]:
    text = md_path.read_text(encoding="utf-8")
    tables = collect_tables(text.splitlines())
    metadata = read_metadata(text, md_path)
    wb = Workbook()
    wb.remove(wb.active)
    add_info_sheet(wb, metadata)
    used: set[str] = set()
    header_fill = PatternFill("solid", fgColor="14532D")
    header_font = Font(color="FFFFFF", bold=True)

    for index, (heading, rows) in enumerate(tables, start=1):
        name = unique_name(clean_name(heading, f"Table {index}"), used)
        ws = wb.create_sheet(name)
        width = max(len(r) for r in rows)
        for row in rows:
            ws.append(row + [""] * (width - len(row)))
        for col in range(1, width + 1):
            cell = ws.cell(row=1, column=col)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(vertical="top", wrap_text=True)
        ws.freeze_panes = "A2"
        if ws.max_row > 1:
            ws.auto_filter.ref = ws.dimensions
        for col in range(1, width + 1):
            longest = max(
                (
                    len(str(ws.cell(row=r, column=col).value or ""))
                    for r in range(1, ws.max_row + 1)
                ),
                default=10,
            )
            ws.column_dimensions[get_column_letter(col)].width = min(
                max(longest + 2, 10), 60
            )

    wb.save(xlsx_path)
    rows = sum(ws.max_row for ws in wb.worksheets)
    return len(tables), rows, metadata["BMAD agent"]


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: md_to_xlsx.py input.md output.xlsx")
    md_path = Path(sys.argv[1])
    xlsx_path = Path(sys.argv[2])
    xlsx_path.parent.mkdir(parents=True, exist_ok=True)
    tables, rows, agent = convert(md_path, xlsx_path)
    print(
        f"{md_path.name} -> {xlsx_path.name}: {tables} tables, {rows} rows, "
        f"agent {agent}"
    )


if __name__ == "__main__":
    main()
