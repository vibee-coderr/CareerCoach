import { useMemo, useState } from "react";
import "./ResumeVersionCompare.css";

const formatDate = (value) => new Date(value).toLocaleDateString(undefined, {
  year: "numeric", month: "short", day: "numeric",
});

function ResumeVersionCompare({ versions }) {
  const [olderSelection, setOlderSelection] = useState("");
  const [newerSelection, setNewerSelection] = useState("");
  const newerId = versions.some((version) => String(version.id) === newerSelection)
    ? newerSelection
    : String(versions[0]?.id || "");
  const olderId = versions.some((version) => String(version.id) === olderSelection)
    ? olderSelection
    : String(versions[1]?.id || "");

  const selectedOlder = useMemo(() => versions.find((version) => String(version.id) === olderId), [versions, olderId]);
  const selectedNewer = useMemo(() => versions.find((version) => String(version.id) === newerId), [versions, newerId]);
  const [older, newer] = selectedOlder && selectedNewer
    ? (new Date(selectedOlder.created_at) <= new Date(selectedNewer.created_at)
      ? [selectedOlder, selectedNewer]
      : [selectedNewer, selectedOlder])
    : [undefined, undefined];
  const addedSkills = newer && older
    ? (newer.skills || []).filter((skill) => !(older.skills || []).some((oldSkill) => oldSkill.toLowerCase() === skill.toLowerCase()))
    : [];
  const remainingGaps = newer && older
    ? (newer.missing_skills || []).filter((skill) => (older.missing_skills || []).some((oldSkill) => oldSkill.toLowerCase() === skill.toLowerCase()))
    : [];
  const resolvedGaps = newer && older
    ? (older.missing_skills || []).filter((skill) => !(newer.missing_skills || []).some((newSkill) => newSkill.toLowerCase() === skill.toLowerCase()))
    : [];
  const scoreChange = newer && older ? newer.score - older.score : 0;

  if (versions.length === 0) return null;

  return (
    <section className="resume-compare surface">
      <div className="resume-compare-heading">
        <div><p className="eyebrow">Progress over time</p><h2>Compare resume versions</h2></div>
        <span>{versions.length} saved {versions.length === 1 ? "version" : "versions"}</span>
      </div>
      {versions.length < 2 ? (
        <p className="resume-compare-empty">Upload a revised resume later to see score changes and newly recognized skills.</p>
      ) : (
        <>
          <div className="resume-version-selectors">
            <label>Version A
              <select value={olderId} onChange={(event) => setOlderSelection(event.target.value)}>
                {versions.map((version) => <option value={version.id} key={version.id}>{formatDate(version.created_at)} · {version.target_role} · {version.score}%</option>)}
              </select>
            </label>
            <label>Version B
              <select value={newerId} onChange={(event) => setNewerSelection(event.target.value)}>
                {versions.map((version) => <option value={version.id} key={version.id}>{formatDate(version.created_at)} · {version.target_role} · {version.score}%</option>)}
              </select>
            </label>
          </div>
          {older && newer && older.id !== newer.id ? (
            <div className="resume-comparison-results">
              <div className="comparison-score">
                <span>Score change</span>
                <strong className={scoreChange >= 0 ? "score-up" : "score-down"}>{scoreChange > 0 ? "+" : ""}{scoreChange}%</strong>
                <small>{older.score}% → {newer.score}%</small>
              </div>
              <div className="comparison-detail"><h3>Skills newly recognized</h3><p>{addedSkills.length ? addedSkills.join(", ") : "No new skills found in this version."}</p></div>
              <div className="comparison-detail"><h3>Gaps cleared</h3><p>{resolvedGaps.length ? resolvedGaps.join(", ") : "No earlier gaps were cleared in this version."}</p></div>
              <div className="comparison-detail"><h3>Gaps still to work on</h3><p>{remainingGaps.length ? remainingGaps.join(", ") : "No earlier gaps remain in the latest analysis."}</p></div>
            </div>
          ) : <p className="resume-compare-empty">Choose two different versions to compare them.</p>}
        </>
      )}
    </section>
  );
}

export default ResumeVersionCompare;
