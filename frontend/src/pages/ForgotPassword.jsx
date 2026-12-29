import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import "./PasswordReset.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const { data } = await api.post("/forgot-password", { email });
      setMessage(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.detail || "Couldn’t request a reset link. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-shell password-reset-page">
      <section className="password-reset-card surface">
        <p className="eyebrow">Account recovery</p>
        <h1>Reset your password</h1>
        <p>Enter the email address on your account. If it exists, we’ll send a one-time reset link.</p>
        <form onSubmit={submit}>
          <label htmlFor="reset-email">Email address</label>
          <input id="reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="reset-success" role="status">{message}</p>}
          <button className="button" type="submit" disabled={loading}>{loading ? "Sending…" : "Send reset link"}</button>
        </form>
        <Link to="/login">Back to login</Link>
      </section>
    </main>
  );
}

export default ForgotPassword;
