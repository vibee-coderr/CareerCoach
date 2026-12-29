function InterviewHistory({ history }) {
  const getScoreClass = (score) => {
    if (score >= 8) return "score-good";
    if (score >= 5) return "score-average";
    return "score-poor";
  };

  return (
    <section className="history-card">
      <h2>Recent Interview Questions</h2>
      {history.length === 0 ? (
        <p className="history-empty">Your completed interview questions will appear here.</p>
      ) : (
        <div className="history-table-wrap">
          <table className="history-table">
            <thead>
              <tr><th>Role</th><th>Topic</th><th>Score</th><th>Question</th></tr>
            </thead>
            <tbody>
              {history.map((item) => (
                <tr key={item.id}>
                  <td>{item.role}</td>
                  <td>{item.topic}</td>
                  <td className={getScoreClass(item.score)}>{item.score}/10</td>
                  <td>
                    <p className="history-question">{item.question}</p>
                    <details className="history-feedback">
                      <summary>Review answer and feedback</summary>
                      <div className="history-feedback-content">
                        <h3>Your answer</h3>
                        <p>{item.answer || "No saved answer for this older interview question."}</p>
                        <h3>Coach feedback</h3>
                        <p>{item.feedback || "Feedback details are available for interviews completed after this feature was added."}</p>
                        {item.correct_answer && <><h3>Example answer</h3><p>{item.correct_answer}</p></>}
                        {item.improvement_points?.length > 0 && <><h3>Try next time</h3><ul>{item.improvement_points.map((point, index) => <li key={`${item.id}-${index}`}>{point}</li>)}</ul></>}
                      </div>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default InterviewHistory;
