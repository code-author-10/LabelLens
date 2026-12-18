from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .db import db, one, rows

TITLE = "LabelLens API"


@asynccontextmanager
async def lifespan(app):
    init_db()
    yield


app = FastAPI(title=TITLE, version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


def require(item):
    if item is None:
        raise HTTPException(404, "Record not found")
    return item


def init_db():
    with db() as c:
        c.executescript("""CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY,text TEXT NOT NULL,label_a TEXT NOT NULL,label_b TEXT NOT NULL,confidence INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'Pending',final_label TEXT,review_note TEXT);
        CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,task_id INTEGER NOT NULL REFERENCES tasks(id),decision TEXT NOT NULL,note TEXT NOT NULL,created TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS meta(seed INTEGER PRIMARY KEY);""")
        if not one(c, "SELECT seed FROM meta"):
            c.executemany(
                "INSERT INTO tasks(text,label_a,label_b,confidence,status,final_label,review_note) VALUES (?,?,?,?,?,?,?)",
                [
                    (
                        "Everything arrived quickly and the packaging was excellent.",
                        "Positive",
                        "Positive",
                        95,
                        "Accepted",
                        "Positive",
                        "Clear agreement",
                    ),
                    (
                        "It works, but the battery could be much better.",
                        "Neutral",
                        "Negative",
                        62,
                        "Pending",
                        None,
                        None,
                    ),
                    (
                        "Customer support solved the issue within an hour.",
                        "Positive",
                        "Positive",
                        91,
                        "Pending",
                        None,
                        None,
                    ),
                    (
                        "The application crashed every time I tried to sign in.",
                        "Negative",
                        "Negative",
                        88,
                        "Pending",
                        None,
                        None,
                    ),
                    (
                        "The new interface is different from the previous version.",
                        "Neutral",
                        "Positive",
                        55,
                        "Pending",
                        None,
                        None,
                    ),
                    (
                        "Nothing special, but it does what it says.",
                        "Neutral",
                        "Neutral",
                        79,
                        "Pending",
                        None,
                        None,
                    ),
                ],
            )
            c.execute(
                "INSERT INTO audit(task_id,decision,note,created) VALUES (1,'Accepted','Clear agreement',?)",
                (datetime.now(timezone.utc).isoformat(),),
            )
            c.execute("INSERT INTO meta VALUES(1)")


Label = Literal["Positive", "Neutral", "Negative"]


class Task(BaseModel):
    text: str = Field(min_length=3, max_length=1000)
    label_a: Label
    label_b: Label
    confidence: int = Field(ge=0, le=100)


class Review(BaseModel):
    final_label: Label
    decision: Literal["Accepted", "Corrected"]
    note: str = Field(default="", max_length=500)


@app.get("/api/workspace")
def workspace():
    with db() as c:
        tasks = rows(c, "SELECT * FROM tasks ORDER BY id")
        audit = rows(c, "SELECT * FROM audit ORDER BY id DESC")
    n = len(tasks)
    agree = sum(t["label_a"] == t["label_b"] for t in tasks)
    pa = agree / n if n else 0
    labels = ["Positive", "Neutral", "Negative"]
    pe = (
        sum(
            sum(t["label_a"] == x for t in tasks)
            / n
            * sum(t["label_b"] == x for t in tasks)
            / n
            for x in labels
        )
        if n
        else 0
    )
    kappa = round((pa - pe) / (1 - pe), 3) if n and abs(1 - pe) > 1e-9 else None
    return {
        "tasks": tasks,
        "audit": audit,
        "metrics": {
            "agreement": round(pa * 100, 1),
            "kappa": kappa,
            "total": n,
            "pending": sum(t["status"] == "Pending" for t in tasks),
            "reviewed": sum(t["status"] != "Pending" for t in tasks),
        },
    }


@app.post("/api/tasks", status_code=201)
def add_task(task: Task):
    with db() as c:
        cur = c.execute(
            "INSERT INTO tasks(text,label_a,label_b,confidence) VALUES (?,?,?,?)",
            (task.text, task.label_a, task.label_b, task.confidence),
        )
        return {"id": cur.lastrowid}


@app.post("/api/tasks/{task_id}/review")
def review(task_id: int, review: Review):
    with db() as c:
        task = require(one(c, "SELECT * FROM tasks WHERE id=?", (task_id,)))
        if task["status"] != "Pending":
            raise HTTPException(409, "Task already reviewed")
        if review.decision == "Accepted" and review.final_label != task["label_a"]:
            raise HTTPException(422, "Accept must retain annotator A's label")
        if review.decision == "Corrected" and review.final_label == task["label_a"]:
            raise HTTPException(
                422, "Corrected label must differ from annotator A's label"
            )
        c.execute(
            "UPDATE tasks SET status=?,final_label=?,review_note=? WHERE id=?",
            (review.decision, review.final_label, review.note, task_id),
        )
        c.execute(
            "INSERT INTO audit(task_id,decision,note,created) VALUES (?,?,?,?)",
            (
                task_id,
                review.decision,
                review.note,
                datetime.now(timezone.utc).isoformat(),
            ),
        )
    return {"ok": True}


# Serve the compiled SPA when available; API routes remain higher priority.
DIST = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="frontend")
