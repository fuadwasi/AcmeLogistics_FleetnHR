"""Build the user-stories workbook from the Markdown story document.

The generic table converter cannot see numbered Given/When/Then criteria, so this
script parses the story blocks directly. It keeps the workbook and the Markdown
in step because the Markdown is the only source.

Usage: python scripts/user_stories_to_xlsx.py input.md output.xlsx
"""
from __future__ import annotations

import re
import sys
from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

STORY_HEADING = re.compile(r"^##\s+(US-\d+)\s+(.+?)\s*$")
META = re.compile(r"^\*\*Epic:\*\*\s*(.+?)\s*·\s*\*\*Persona:\*\*\s*(.+?)\s*·\s*\*\*Priority:\*\*\s*(.+?)\s*$")
STATEMENT = re.compile(r"^\*\*Statement:\*\*\s*(.+?)\s*$")
VALUE = re.compile(r"^\*\*Value:\*\*\s*(.+?)\s*$")
TESTS = re.compile(r"^\*\*Tests:\*\*\s*(.+?)\s*$")
CRITERION = re.compile(
    r"^(\d+)\.\s+\*\*Given\*\*\s+(.*?)\s+\*\*When\*\*\s+(.*?)\s+\*\*Then\*\*\s+(.*?)\s+\(`([^`]+)`\)\s*$"
)
AGENT_LINE = re.compile(r"^BMAD agent:\s*(.+?)\s*$", re.MULTILINE)


def parse(text: str) -> list[dict[str, object]]:
    stories: list[dict[str, object]] = []
    current: dict[str, object] | None = None
    for raw in text.splitlines():
        line = raw.strip()
        heading = STORY_HEADING.match(line)
        if heading:
            current = {
                "id": heading.group(1),
                "title": heading.group(2),
                "epic": "",
                "persona": "",
                "priority": "",
                "statement": "",
                "value": "",
                "tests": "",
                "criteria": [],
            }
            stories.append(current)
            continue
        if current is None:
            continue
        meta = META.match(line)
        if meta:
            current["epic"] = meta.group(1)
            current["persona"] = meta.group(2)
            current["priority"] = meta.group(3)
            continue
        statement = STATEMENT.match(line)
        if statement:
            current["statement"] = statement.group(1)
            continue
        value = VALUE.match(line)
        if value:
            current["value"] = value.group(1)
            continue
        tests = TESTS.match(line)
        if tests:
            current["tests"] = tests.group(1)
            continue
        criterion = CRITERION.match(line)
        if criterion:
            current["criteria"].append(
                {
                    "number": int(criterion.group(1)),
                    "given": criterion.group(2),
                    "when": criterion.group(3),
                    "then": criterion.group(4),
                    "test": criterion.group(5),
                }
            )
    return stories


def write_workbook(stories: list[dict[str, object]], md_path: Path, out: Path) -> None:
    text = md_path.read_text(encoding="utf-8")
    agent_match = AGENT_LINE.search(text)
    agent = agent_match.group(1).strip() if agent_match else "Unknown"
    wb = Workbook()
    wb.remove(wb.active)

    info = wb.create_sheet("Document Info")
    info.append(["Field", "Value"])
    for key, value in [
        ("Document", "User Stories"),
        ("Source", md_path.as_posix()),
        ("BMAD agent", agent),
        ("Status", "Approved for design"),
        ("Generated", date.today().isoformat()),
        ("Story count", str(len(stories))),
        (
            "Acceptance criteria count",
            str(sum(len(s["criteria"]) for s in stories)),
        ),
        ("Attribution", f"BMAD agent: {agent}"),
    ]:
        info.append([key, value])

    story_ws = wb.create_sheet("Stories")
    story_ws.append(
        [
            "Story",
            "Title",
            "Epic",
            "Persona",
            "Priority",
            "Statement",
            "Value",
            "Acceptance criteria",
            "Tests",
        ]
    )
    for story in stories:
        story_ws.append(
            [
                story["id"],
                story["title"],
                story["epic"],
                story["persona"],
                story["priority"],
                story["statement"],
                story["value"],
                len(story["criteria"]),
                story["tests"],
            ]
        )

    ac_ws = wb.create_sheet("Acceptance Criteria")
    ac_ws.append(["Story", "Criterion", "Given", "When", "Then", "Test"])
    for story in stories:
        for criterion in story["criteria"]:
            ac_ws.append(
                [
                    story["id"],
                    criterion["number"],
                    criterion["given"],
                    criterion["when"],
                    criterion["then"],
                    criterion["test"],
                ]
            )

    header_fill = PatternFill("solid", fgColor="14532D")
    header_font = Font(color="FFFFFF", bold=True)
    widths = {
        "Stories": [10, 34, 10, 26, 10, 60, 50, 18, 70],
        "Acceptance Criteria": [10, 10, 50, 50, 60, 60],
    }
    for ws, columns in [(info, [20, 80]), (story_ws, widths["Stories"]), (ac_ws, widths["Acceptance Criteria"])]:
        for cell in ws[1]:
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(vertical="top", wrap_text=True)
        ws.freeze_panes = "A2"
        if ws.max_row > 1:
            ws.auto_filter.ref = ws.dimensions
        for index, width in enumerate(columns, start=1):
            ws.column_dimensions[get_column_letter(index)].width = width

    out.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out)
    print(
        f"{md_path.name} -> {out.name}: {len(stories)} stories, "
        f"{sum(len(s['criteria']) for s in stories)} criteria, agent {agent}"
    )


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: user_stories_to_xlsx.py input.md output.xlsx")
    md_path = Path(sys.argv[1])
    out = Path(sys.argv[2])
    write_workbook(parse(md_path.read_text(encoding="utf-8")), md_path, out)


if __name__ == "__main__":
    main()
