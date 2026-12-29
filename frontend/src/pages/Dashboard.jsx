import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";

import "./Dashboard.css";

import CareerScore from "../components/CareerScore";
import StatCard from "../components/StatCard";
import TopicCard from "../components/TopicCard";
import PerformanceChart from "../components/PerformanceChart";
import InterviewHistory from "../components/InterviewHistory";

const getDashboardData = async () => {
  const [progressRes, dashboardRes, historyRes, preferencesRes] = await Promise.all([
    api.get("/progress"),
    api.get("/dashboard"),
    api.get("/history"),
    api.get("/preferences"),
  ]);
  return {
    progress: progressRes.data,
    dashboard: dashboardRes.data,
    history: historyRes.data,
    targetRole: preferencesRes.data.target_role,
  };
};

function Dashboard() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [history, setHistory] = useState([]);
  const [targetRole, setTargetRole] = useState("AI Engineer");
  const [roleDraft, setRoleDraft] = useState("AI Engineer");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingRole, setSavingRole] = useState(false);
  const [error, setError] = useState("");
  const [roleMessage, setRoleMessage] = useState("");

  const loadDashboard = useCallback(async (showLoading = true) => {
    if (!showLoading) setRefreshing(true);
    setError("");

    try {
      const data = await getDashboardData();
      setProgress(data.progress);
      setDashboard(data.dashboard);
      setHistory(data.history);
      setTargetRole(data.targetRole);
      setRoleDraft(data.targetRole);
    } catch (err) {
      console.error("Unable to load dashboard", err);
      setError("Your dashboard couldn’t load. Check your connection and try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getDashboardData()
      .then((data) => {
        if (!active) return;
        setProgress(data.progress);
        setDashboard(data.dashboard);
        setHistory(data.history);
        setTargetRole(data.targetRole);
        setRoleDraft(data.targetRole);
      })
      .catch((err) => {
        console.error("Unable to load dashboard", err);
        if (active) setError("Your dashboard couldn’t load. Check your connection and try again.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") loadDashboard(false);
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadDashboard]);

  const saveTargetRole = async (event) => {
    event.preventDefault();
    const nextRole = roleDraft.trim();
    if (nextRole.length < 2 || nextRole.length > 100) {
      setRoleMessage("Enter a role between 2 and 100 characters.");
      return;
    }

    setSavingRole(true);
    setRoleMessage("");
    try {
      const { data } = await api.put("/preferences", { target_role: nextRole });
      setTargetRole(data.target_role);
      setRoleDraft(data.target_role);
      setRoleMessage("Target role saved.");
    } catch (err) {
      setRoleMessage(err.response?.data?.detail || "Couldn’t save your target role. Try again.");
    } finally {
      setSavingRole(false);
    }
  };

  const downloadReport = async () => {
    try {
      const response = await api.get("/download-report", { responseType: "blob" });
      const contentType = response.headers["content-type"] || "";
      if (!contentType.includes("application/pdf")) {
        const text = await new Response(response.data).text();
        throw new Error(text || "Unable to download report.");
      }
      const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "AI_Career_Report.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download report failed", err);
      alert(err.message || "Unable to download report. Please try again.");
    }
  };

  const clearHistory = async () => {
    if (!window.confirm("Clear all interview history? This cannot be undone.")) return;

    try {
      await api.delete("/clear-history");
      await loadDashboard(false);
    } catch (err) {
      console.error("Clear history failed", err);
      alert("Unable to clear history. Please try again.");
    }
  };

  if (loading) {
    return <main className="page-shell dashboard-container"><div className="dashboard-loading" role="status">Loading your dashboard…</div></main>;
  }

  if (!progress || !dashboard) {
    return (
      <main className="page-shell dashboard-container">
        <section className="dashboard-error" role="alert">
          <h1>Dashboard unavailable</h1>
          <p>{error || "We couldn’t load your dashboard."}</p>
          <button className="button" onClick={() => loadDashboard()}>Try again</button>
        </section>
      </main>
    );
  }

  const resumeScore = dashboard.resume_score || 0;
  const hasInterviews = history.length > 0;

  return (
    <main className="page-shell dashboard-container">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">Your progress, in one place</p>
          <h1>Career dashboard</h1>
          <p>Keep your goals and practice history moving forward.</p>
        </div>
        <button className="button button-secondary dashboard-refresh" onClick={() => loadDashboard(false)} disabled={refreshing}>
          {refreshing ? "Refreshing…" : "Refresh dashboard"}
        </button>
      </header>

      {error && <p className="dashboard-notice" role="status">{error}</p>}

      <section className="target-role-card surface">
        <div className="target-role-copy">
          <p className="eyebrow">Your next step</p>
          <h2>Choose a target role</h2>
          <p>Save a role to use as the starting point for your next mock interview.</p>
        </div>
        <form className="target-role-form" onSubmit={saveTargetRole}>
          <label htmlFor="target-role">Target role</label>
          <div className="target-role-controls">
            <input
              id="target-role"
              value={roleDraft}
              onChange={(event) => { setRoleDraft(event.target.value); setRoleMessage(""); }}
              maxLength={100}
              placeholder="e.g. Data Analyst"
            />
            <button className="button" type="submit" disabled={savingRole}>
              {savingRole ? "Saving…" : "Save role"}
            </button>
          </div>
          <div className="target-role-footer">
            <span>{roleMessage || `Saved for practice: ${targetRole}`}</span>
            <button className="text-button" type="button" onClick={() => navigate("/interview", { state: { role: targetRole } })}>
              Practice this role →
            </button>
          </div>
        </form>
      </section>

      <CareerScore resumeScore={resumeScore} interviewScore={progress.average_score} />

      <section className="stats-grid" aria-label="Career statistics">
        <StatCard title="Resume Score" value={`${resumeScore}%`} icon="📄" />
        <StatCard title="Interview Avg" value={`${progress.average_score}/10`} icon="🎯" />
        <StatCard title="Questions" value={progress.total_questions} icon="❔" />
        <StatCard title="Best Topic" value={dashboard.best_topic || "—"} icon="🏆" />
      </section>

      {hasInterviews ? (
        <>
          <PerformanceChart scores={dashboard.recent_scores || []} />
          <section className="topic-grid">
            <TopicCard title="💪 Strong Topics" topics={progress.strong_topics || []} color="green" />
            <TopicCard
              title="📉 Topics to Practice"
              topics={progress.weak_topics || []}
              color="red"
              onTopicClick={(focusTopic) => navigate("/interview", { state: { role: targetRole, focusTopic } })}
            />
          </section>
        </>
      ) : (
        <section className="dashboard-empty surface">
          <span className="empty-icon" aria-hidden="true">✦</span>
          <div>
            <p className="eyebrow">A fresh start</p>
            <h2>Your interview progress will appear here</h2>
            <p>Start a mock interview for {targetRole} to get your first score and build a practice history.</p>
          </div>
          <button className="button" onClick={() => navigate("/interview", { state: { role: targetRole } })}>Start your first interview</button>
        </section>
      )}

      <div className="dashboard-actions">
        <button className="button button-secondary" onClick={downloadReport} disabled={!hasInterviews}>Download report</button>
        <button className="button button-danger" onClick={clearHistory} disabled={!hasInterviews}>Clear history</button>
      </div>

      <InterviewHistory history={history} />
    </main>
  );
}

export default Dashboard;
