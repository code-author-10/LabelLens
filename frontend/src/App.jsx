import React, { useState, useEffect } from "react";
import {
  ScanEye,
  ListChecks,
  ScrollText,
  CheckCircle2,
  GitCompare,
  Layers,
  Plus,
} from "lucide-react";
import {
  Shell,
  Header,
  Stat,
  Panel,
  Field,
  Select,
  Empty,
  Meter,
  Badge,
  Loading,
  useResource,
} from "./shared.jsx";
const labels = ["Positive", "Neutral", "Negative"];
const nav = [
  { label: "Review queue", icon: ListChecks },
  { label: "Audit log", icon: ScrollText },
  { label: "New annotation", icon: Plus },
];
const tone = (x) =>
  x === "Positive" ? "good" : x === "Negative" ? "bad" : "warn";
export default function App() {
  const [page, setPage] = useState("Review queue"),
    [filter, setFilter] = useState("Pending"),
    [selected, setSelected] = useState(null),
    [reviewLabel, setReviewLabel] = useState(""),
    [note, setNote] = useState(""),
    [form, setForm] = useState({
      text: "",
      label_a: "Positive",
      label_b: "Positive",
      confidence: 80,
    });
  const r = useResource("/workspace"),
    d = r.data;
  const list =
    d?.tasks.filter(
      (t) =>
        filter === "All" ||
        (filter === "Disagreement"
          ? t.label_a !== t.label_b
          : filter === "Low confidence"
            ? t.confidence < 75
            : t.status === filter),
    ) || [];
  const task = list.find((t) => t.id === selected) || list[0];
  useEffect(() => {
    setReviewLabel(task?.label_a || "");
    setNote("");
  }, [task?.id]);
  const submit = async (e) => {
    e.preventDefault();
    if (
      await r.mutate("/tasks/" + task.id + "/review", "POST", {
        final_label: reviewLabel,
        decision: reviewLabel === task.label_a ? "Accepted" : "Corrected",
        note,
      })
    )
      setSelected(null);
  };
  const add = async (e) => {
    e.preventDefault();
    if (
      await r.mutate("/tasks", "POST", {
        ...form,
        confidence: Number(form.confidence),
      })
    ) {
      setForm({ ...form, text: "" });
      setPage("Review queue");
      setFilter("Pending");
    }
  };
  const change = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Shell
      brand="LabelLens"
      tagline="Annotation quality"
      Icon={ScanEye}
      nav={nav}
      active={page}
      onNavigate={setPage}
      {...r}
      onReload={r.load}
    >
      {!d ? (
        r.loading ? (
          <Loading />
        ) : (
          <Empty text="Unable to load the workspace. Check the API and use the reload button." />
        )
      ) : (
        <>
          <Header
            title={page === "Review queue" ? "Review queue" : page}
            description="Sentiment labels from two annotators."
          />
          <div className="stats">
            <Stat
              label="Raw agreement"
              value={d.metrics.agreement + "%"}
              icon={GitCompare}
              note="Annotator A vs B"
            />
            <Stat
              label="Cohen’s kappa"
              value={d.metrics.kappa ?? "N/A"}
              icon={Layers}
              note="Chance-adjusted agreement"
            />
            <Stat
              label="Pending review"
              value={d.metrics.pending}
              icon={ListChecks}
              note={d.metrics.reviewed + " of " + d.metrics.total + " reviewed"}
            />
          </div>
          {page === "Review queue" && (
            <div className="columns lens-cols">
              <Panel title="Sentiment records" detail="">
                <div className="flex" style={{ marginBottom: 18 }}>
                  {["Pending", "All", "Disagreement", "Low confidence"].map(
                    (x) => (
                      <button
                        key={x}
                        onClick={() => setFilter(x)}
                        className={"chip " + (filter === x ? "selected" : "")}
                      >
                        {x}
                      </button>
                    ),
                  )}
                </div>
                {list.length ? (
                  list.map((t) => (
                    <button
                      key={t.id}
                      className={
                        "task-row " + (task?.id === t.id ? "picked" : "")
                      }
                      onClick={() => setSelected(t.id)}
                    >
                      <div className="spread">
                        <strong className="small">
                          Record #{String(t.id).padStart(3, "0")}
                        </strong>
                        <Badge tone={t.status === "Pending" ? "warn" : "good"}>
                          {t.status}
                        </Badge>
                      </div>
                      <p>{t.text}</p>
                      <div className="spread">
                        <span className="small muted">
                          {t.label_a === t.label_b
                            ? "Labels agree"
                            : "Labels disagree"}
                        </span>
                        <span className="small muted">
                          {t.confidence}% confidence
                        </span>
                      </div>
                    </button>
                  ))
                ) : (
                  <Empty text="No records match this filter." />
                )}
              </Panel>
              <Panel
                title={task ? "Review record #" + task.id : "Record details"}
                detail="Annotator A supplies the proposed label."
              >
                {task ? (
                  <div className="stack">
                    <div className="transcript">“{task.text}”</div>
                    <div className="annotation-pair">
                      {[
                        ["Annotator A", task.label_a],
                        ["Annotator B", task.label_b],
                      ].map(([l, v]) => (
                        <div key={l}>
                          <span className="muted small">{l}</span>
                          <Badge tone={tone(v)}>{v}</Badge>
                        </div>
                      ))}
                    </div>
                    <div>
                      <div className="spread small">
                        <span>Reported confidence</span>
                        <strong>{task.confidence}%</strong>
                      </div>
                      <Meter value={task.confidence} />
                    </div>
                    {task.status === "Pending" ? (
                      <form className="form" onSubmit={submit}>
                        <Select
                          label="Final label"
                          value={reviewLabel}
                          onChange={(e) => setReviewLabel(e.target.value)}
                        >
                          {labels.map((l) => (
                            <option key={l}>{l}</option>
                          ))}
                        </Select>
                        <label>
                          Review note
                          <textarea
                            value={note}
                            maxLength={500}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Optional rationale"
                          />
                        </label>
                        <button className="primary">
                          <CheckCircle2 size={17} />
                          {reviewLabel === task.label_a
                            ? "Accept proposed label"
                            : "Save corrected label"}
                        </button>
                      </form>
                    ) : (
                      <div className="callout">
                        <strong>Final result: {task.final_label}</strong>
                        <p>{task.review_note || "No note provided."}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <Empty text="Select a record." />
                )}
              </Panel>
            </div>
          )}
          {page === "Audit log" && (
            <Panel title="Review history" detail="">
              {d.audit.length ? (
                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Record</th>
                        <th>Decision</th>
                        <th>Note</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.audit.map((a) => (
                        <tr key={a.id}>
                          <td>#{a.task_id}</td>
                          <td>
                            <Badge tone="good">{a.decision}</Badge>
                          </td>
                          <td>{a.note || "—"}</td>
                          <td>{new Date(a.created).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty />
              )}
            </Panel>
          )}
          {page === "New annotation" && (
            <Panel title="Create a sentiment example">
              <form className="form" onSubmit={add}>
                <label>
                  Text sample
                  <textarea
                    required
                    minLength={3}
                    maxLength={1000}
                    value={form.text}
                    onChange={(e) => change("text", e.target.value)}
                  />
                </label>
                <div className="form-grid">
                  {["label_a", "label_b"].map((k, i) => (
                    <Select
                      key={k}
                      label={"Annotator " + ["A", "B"][i]}
                      value={form[k]}
                      onChange={(e) => change(k, e.target.value)}
                    >
                      {labels.map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </Select>
                  ))}
                </div>
                <Field
                  label="Confidence (%)"
                  type="number"
                  min="0"
                  max="100"
                  required
                  value={form.confidence}
                  onChange={(e) => change("confidence", e.target.value)}
                />
                <button className="primary">
                  <Plus size={16} /> Add record
                </button>
              </form>
            </Panel>
          )}
        </>
      )}
    </Shell>
  );
}
