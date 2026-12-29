import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../api";
import "./Interview.css";

function Interview() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const routeRole = state?.role?.trim();
  const focusTopic = state?.focusTopic?.trim() || "";
  const [role, setRole] = useState(routeRole || "AI Engineer");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [roleLoading, setRoleLoading] = useState(!routeRole);
  const [difficulty, setDifficulty] = useState("Medium");
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [interviewId, setInterviewId] = useState("");
  const [questionNumber, setQuestionNumber] = useState(1);
  const [timeLeft, setTimeLeft] = useState(300);
  const [error, setError] = useState("");

  useEffect(() => {
    if (routeRole) return undefined;

    let active = true;
    api.get("/preferences")
      .then(({ data }) => {
        if (active && data.target_role) setRole(data.target_role);
      })
      .catch(() => {
        // Keep the default role available if preferences cannot be loaded.
      })
      .finally(() => {
        if (active) setRoleLoading(false);
      });

    return () => { active = false; };
  }, [routeRole]);

  useEffect(() => {
    if (!question) return undefined;
    const timer = setInterval(() => setTimeLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [question]);

  const formattedTime = `${String(Math.floor(timeLeft / 60)).padStart(2, "0")}:${String(timeLeft % 60).padStart(2, "0")}`;

  const startInterview = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/start-interview", {
        role,
        skills: [],
        difficulty,
        total_questions: totalQuestions,
        focus_topic: focusTopic || null,
      });
      setQuestion(data.data.question);
      setInterviewId(data.interview_id);
      setQuestionNumber(1);
      setTimeLeft(300);
    } catch {
      setError("We couldn’t start the interview. Please check the API and try again.");
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async () => {
    if (!answer.trim()) {
      setError("Write an answer before submitting.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/chat-interview", {
        interview_id: interviewId,
        role,
        question,
        answer,
        difficulty,
        question_number: questionNumber,
        total_questions: totalQuestions,
        focus_topic: focusTopic || null,
      });
      setEvaluation(data.evaluation);
      setAnswer("");
      if (data.completed) {
        setQuestion("");
        setTimeout(() => navigate("/summary"), 1400);
      } else {
        setQuestion(data.next_question.question);
        setQuestionNumber(data.question_number);
        setTimeLeft(300);
      }
    } catch {
      setError("We couldn’t evaluate that answer. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const progress = ((question ? questionNumber : 0) / totalQuestions) * 100;

  return (
    <main className="page-shell interview-container">
      <header className="interview-header">
        <p className="eyebrow">Interview studio</p>
        <h1 className="page-title">Practice with purpose.</h1>
        <p className="page-subtitle">A focused mock interview for <strong>{role}</strong>, with feedback after every response.</p>
      </header>

      <section className="interview-layout">
        <aside className="interview-sidebar surface">
          <span className="role-label">Target role</span>
          <h2>{role}</h2>
          {focusTopic && <p className="focus-topic-badge">Focused on {focusTopic}</p>}
          {question ? (
            <>
              <div className="timer-label">Time remaining</div>
              <div className={timeLeft < 60 ? "timer urgent" : "timer"}>{formattedTime}</div>
              <div className="progress-meta"><span>Question {questionNumber} of {totalQuestions}</span><span>{Math.round(progress)}%</span></div>
              <div className="progress-bar"><span style={{ width: `${progress}%` }} /></div>
            </>
          ) : (
            <div className="session-settings">
              <label>
                Difficulty
                <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
                  <option>Easy</option><option>Medium</option><option>Hard</option>
                </select>
              </label>
              <label>
                Questions
                <select value={totalQuestions} onChange={(event) => setTotalQuestions(Number(event.target.value))}>
                  <option value={5}>5 questions</option><option value={10}>10 questions</option><option value={15}>15 questions</option>
                </select>
              </label>
              <button className="button" onClick={startInterview} disabled={loading || roleLoading}>
                {roleLoading ? "Loading your role…" : loading ? "Starting…" : "Start practice"}
              </button>
            </div>
          )}
        </aside>

        <section className="question-panel surface">
          {question ? (
            <>
              <p className="eyebrow">Current question</p>
              <h2>{question}</h2>
              <textarea
                className="answer-box"
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="Structure your answer clearly. Include examples where useful."
                aria-label="Your interview answer"
              />
              <div className="answer-actions">
                <span>{answer.length} characters</span>
                <div>
                  <button className="button button-secondary" onClick={() => navigate("/summary")}>End session</button>
                  <button className="button" onClick={submitAnswer} disabled={loading}>
                    {loading ? "Evaluating…" : "Submit answer"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="empty-session">
              <span aria-hidden="true">✦</span>
              <h2>Set up your practice session</h2>
              <p>Choose a difficulty and session length, then start your first question.</p>
            </div>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          {evaluation && (
            <article className="feedback-card" aria-live="polite">
              <div><p className="eyebrow">Latest feedback</p><h3>Score: {evaluation.score}/10</h3></div>
              <p>{evaluation.feedback}</p>
              <details><summary>View a strong answer</summary><p>{evaluation.correct_answer}</p></details>
              {evaluation.improvement_points?.length > 0 && <ul>{evaluation.improvement_points.map((point, index) => <li key={index}>{point}</li>)}</ul>}
            </article>
          )}
        </section>
      </section>
    </main>
  );
}

export default Interview;
