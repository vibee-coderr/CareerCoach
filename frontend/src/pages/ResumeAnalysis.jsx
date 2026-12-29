import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import "./ResumeAnalysis.css";
import UploadCard from "../components/UploadCard";
import ResumeScoreCard from "../components/ResumeScoreCard";
import SkillsCard from "../components/SkillsCard";
import MissingSkillsCard from "../components/MissingSkillsCard";
import RoadmapCard from "../components/RoadmapCard";
import ResumeVersionCompare from "../components/ResumeVersionCompare";

function ResumeAnalysis() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [role, setRole] = useState("AI Engineer");
  const [analysis, setAnalysis] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [versionsError, setVersionsError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([api.get("/preferences"), api.get("/resume-versions"), api.get("/resume-latest")])
      .then(([preferences, history, latest]) => {
        if (!active) return;
        setRole(preferences.data.target_role || "AI Engineer");
        setVersions(history.data);
        setAnalysis(latest.data.analysis || null);
      })
      .catch(() => {
        if (active) setVersionsError("Saved resume history is temporarily unavailable.");
      });
    return () => { active = false; };
  }, []);

  const analyzeResume = async () => {
    if (!file) {
      setError("Choose a PDF resume before running an analysis.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("role", role);
      const { data } = await api.post("/analyze-resume", formData);
      setAnalysis(data);
      api.put("/preferences", { target_role: role }).catch(() => {});
      try {
        const history = await api.get("/resume-versions");
        setVersions(history.data);
      } catch {
        setVersionsError("Your analysis was saved, but version history could not refresh.");
      }
    } catch (err) {
      setError(err.response?.data?.detail || "We couldn’t analyze the resume. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-shell resume-container">
      <section className="resume-hero">
        <p className="eyebrow">A clearer path to your next role</p>
        <h1 className="page-title">Turn your resume into a career plan.</h1>
        <p className="page-subtitle">See your strengths, find skill gaps, and build a practical learning plan for the role you want.</p>
        <div className="trust-row"><span>Personalized skill analysis</span><span>Progress you can track</span><span>Interview practice by topic</span></div>
      </section>

      <UploadCard file={file} role={role} setRole={setRole} setFile={setFile} analyzeResume={analyzeResume} loading={loading} />
      {error && <p className="form-error" role="alert">{error}</p>}

      {analysis && (
        <section className="analysis-results" aria-live="polite">
          <div className="results-header">
            <div><p className="eyebrow">Your assessment</p><h2>Here’s where to focus next</h2></div>
            <span className="ready-tag">Analysis saved</span>
          </div>
          <ResumeScoreCard missingSkills={analysis.skill_gap?.missing_skills || []} />
          <SkillsCard skills={analysis.analysis?.skills || []} />
          <MissingSkillsCard skills={analysis.skill_gap?.missing_skills || []} />
          <RoadmapCard roadmap={analysis.roadmap || {}} role={analysis.role || role} />
          {(analysis.skill_gap?.missing_skills || []).length > 0 && (
            <section className="focused-practice surface">
              <div><p className="eyebrow">Turn a gap into practice</p><h2>Interview by topic</h2><p>Choose a skill to focus your next mock interview.</p></div>
              <div className="focused-practice-options">
                {analysis.skill_gap.missing_skills.map((skill) => (
                  <button className="topic-practice-button" key={skill} onClick={() => navigate("/interview", { state: { role: analysis.role || role, focusTopic: skill } })}>
                    Practice {skill} →
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="interview-cta">
            <div><h2>Practice for {role}</h2><p>Start a mock interview and focus on one of your skill gaps.</p></div>
            <button className="button" onClick={() => navigate("/interview", { state: { role } })}>Start interview practice</button>
          </div>
        </section>
      )}

      {versionsError && <p className="form-error" role="status">{versionsError}</p>}
      <ResumeVersionCompare versions={versions} />
      {versions.length > 0 && (
        <div className="resume-job-link">
          <div><strong>Have a role in mind?</strong><span>Compare your latest resume analysis with a job posting.</span></div>
          <button className="button button-secondary" onClick={() => navigate("/job-match")}>Match a job description</button>
        </div>
      )}
    </main>
  );
}

export default ResumeAnalysis;
