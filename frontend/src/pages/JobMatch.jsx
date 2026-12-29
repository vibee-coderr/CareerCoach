import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import "./JobMatch.css";

function JobMatch() {
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const matchJob = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await api.post("/match-job", { job_description: jobDescription });
      setResult(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.detail || "Couldn’t match this job right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-shell job-match-page">
      <header>
        <p className="eyebrow">Make the next move with context</p>
        <h1 className="page-title">Match your resume to a job.</h1>
        <p className="page-subtitle">Compare the latest resume analysis on your account with a job description and get focused next steps.</p>
      </header>

      <form className="job-match-form surface" onSubmit={matchJob}>
        <label htmlFor="job-description">Job description</label>
        <textarea
          id="job-description"
          value={jobDescription}
          onChange={(event) => setJobDescription(event.target.value)}
          minLength={80}
          maxLength={20000}
          placeholder="Paste the responsibilities and requirements from the job posting…"
          required
        />
        <div className="job-match-form-footer">
          <span>{jobDescription.length.toLocaleString()} / 20,000 characters</span>
          <button className="button" type="submit" disabled={loading || jobDescription.trim().length < 80}>
            {loading ? "Comparing…" : "Compare with my resume"}
          </button>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {error.includes("Analyze your resume") && <Link to="/">Analyze a resume first</Link>}
      </form>

      {result && (
        <section className="job-match-results" aria-live="polite">
          <div className="job-match-score surface">
            <div className="match-score-ring"><strong>{result.match_score}%</strong></div>
            <div><p className="eyebrow">Your match</p><h2>How your profile lines up</h2><p>{result.summary}</p></div>
          </div>
          <div className="job-match-columns">
            <article className="job-match-panel surface"><h2>Skills that match</h2><SkillList skills={result.matching_skills} empty="No direct matches were found in the saved resume analysis." /></article>
            <article className="job-match-panel surface"><h2>Skills to build</h2><SkillList skills={result.missing_skills} empty="No major skill gaps were identified." /></article>
          </div>
          <article className="job-match-panel surface"><h2>Suggested next steps</h2>
            {result.recommendations?.length ? <ol>{result.recommendations.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ol> : <p>Your experience appears aligned. Tailor your resume to the posting’s language and examples.</p>}
          </article>
        </section>
      )}
    </main>
  );
}

function SkillList({ skills = [], empty }) {
  return skills.length
    ? <ul className="job-skill-list">{skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
    : <p className="job-match-empty">{empty}</p>;
}

export default JobMatch;
