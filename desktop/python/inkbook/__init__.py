"""Build an editable InkBook notebook interchange document.

The app imports the resulting JSON; imported Python is never executed by InkBook.
"""
from __future__ import annotations
import json
from pathlib import Path
from typing import Any

_PAPERS = {"ruled", "wide", "college", "narrow", "blank", "grid", "dots", "graph", "cornell", "music", "daily-planner", "weekly-planner", "monthly-planner", "todo", "meeting", "lecture", "project", "mindmap", "timeline", "budget", "habit", "bullet-journal", "checklist", "calendar", "math-graph"}
_COVERS = {"cover-sage", "cover-rose", "cover-ink", "cover-sky", "cover-cream", "cover-academic", "cover-professional"}

class Page:
    def __init__(self, title: str, paper: str = "ruled") -> None:
        if paper not in _PAPERS:
            raise ValueError(f"Unsupported paper style: {paper}")
        self.title, self.paper = str(title), paper
        self.blocks: list[dict[str, Any]] = []

    def add_heading(self, text: str, level: int = 2) -> "Page":
        if level not in (1, 2, 3): raise ValueError("Heading level must be 1, 2, or 3")
        return self._add("heading", text=str(text), level=level)
    def add_paragraph(self, text: str) -> "Page": return self._add("paragraph", text=str(text))
    def add_bullet_list(self, items: list[str]) -> "Page": return self._add("bullet_list", items=[str(item) for item in items])
    def add_numbered_list(self, items: list[str]) -> "Page": return self._add("numbered_list", items=[str(item) for item in items])
    def add_code_block(self, code: str, language: str = "text") -> "Page": return self._add("code", text=str(code), language=str(language))
    def add_quote(self, text: str) -> "Page": return self._add("quote", text=str(text))
    def add_divider(self) -> "Page": return self._add("divider")
    def _add(self, kind: str, **values: Any) -> "Page":
        if len(self.blocks) >= 500: raise ValueError("A page can contain at most 500 blocks")
        self.blocks.append({"type": kind, **values}); return self
    def _serialize(self) -> dict[str, Any]: return {"title": self.title, "paper": self.paper, "blocks": self.blocks}

class Notebook:
    def __init__(self, title: str, description: str = "") -> None:
        self.title, self.description, self.cover = str(title), str(description), "cover-sage"
        self.pages: list[Page] = []
    def set_cover(self, cover: str) -> "Notebook":
        if cover not in _COVERS: raise ValueError(f"Unsupported built-in cover: {cover}")
        self.cover = cover; return self
    def add_page(self, title: str, paper: str = "ruled") -> Page:
        if len(self.pages) >= 100: raise ValueError("A notebook can contain at most 100 pages")
        page = Page(title, paper); self.pages.append(page); return page
    def to_dict(self) -> dict[str, Any]:
        if not self.pages: raise ValueError("Add at least one page before saving")
        return {"format": "inkbook-notes", "version": 1, "title": self.title, "description": self.description, "cover": self.cover, "pages": [page._serialize() for page in self.pages]}
    def save(self, path: str | Path = "notes.inkbook-notes") -> Path:
        target = Path(path); target.write_text(json.dumps(self.to_dict(), ensure_ascii=False, indent=2), encoding="utf-8"); return target

__all__ = ["Notebook", "Page"]
