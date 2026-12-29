import { useEffect, useMemo, useState } from "react";
import api from "../api";
import "./RoadmapCard.css";

const statusLabels = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
};

function RoadmapCard({ roadmap, role }) {
  const entries = Object.entries(roadmap || {});
  const [progress, setProgress] = useState({});
  const [saving, setSaving] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/roadmap-progress", { params: { target_role: role } })
      .then(({ data }) => {
        if (active) {
          setProgress(Object.fromEntries(data.map((item) => [item.skill, item.status])));
        }
      })
      .catch(() => {
        if (active) setMessage("Progress tracking is unavailable right now.");
      });
    return () => { active = false; };
  }, [role]);

  const completedCount = useMemo(
    () => entries.filter(([, item]) => progress[item.skill] === "completed").length,
    [entries, progress]
  );
  const completion = entries.length ? Math.round((completedCount / entries.length) * 100) : 0;

  const updateStatus = async (skill, status) => {
    setSaving(skill);
    setMessage("");
    try {
      await api.put("/roadmap-progress", { target_role: role, skill, status });
      setProgress((current) => ({ ...current, [skill]: status }));
    } catch (error) {
      setMessage(error.response?.data?.detail || "Couldn’t update this roadmap step.");
    } finally {
      setSaving("");
    }
  };

  return (
    <section className="roadmap-card">
      <div className="roadmap-heading">
        <div><p className="eyebrow">A practical next step</p><h2>Learning roadmap</h2></div>
        {entries.length > 0 && <span className="roadmap-progress-label">{completion}% complete</span>}
      </div>
      {entries.length > 0 && (
        <div className="roadmap-progress-track" role="progressbar" aria-valuenow={completion} aria-valuemin="0" aria-valuemax="100">
          <span style={{ width: `${completion}%` }} />
        </div>
      )}
      {message && <p className="roadmap-message" role="status">{message}</p>}
      <div className="roadmap-list">
        {entries.map(([week, item]) => {
          const status = progress[item.skill] || "not_started";
          return (
            <article className={`roadmap-week roadmap-${status}`} key={week}>
              <div className="roadmap-week-heading"><span>{week}</span><span className="roadmap-status-dot" /></div>
              <h3>{item.skill}</h3>
              <ul>{item.topics.map((topic, index) => <li key={`${item.skill}-${index}`}>{topic}</li>)}</ul>
              <label className="roadmap-status-label">
                Progress
                <select value={status} disabled={saving === item.skill} onChange={(event) => updateStatus(item.skill, event.target.value)}>
                  {Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
            </article>
          );
        })}
      </div>
      {entries.length === 0 && <p className="roadmap-message">Your resume already covers the mapped skills for this role.</p>}
    </section>
  );
}

export default RoadmapCard;
