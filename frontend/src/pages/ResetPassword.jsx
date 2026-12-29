import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../api";
import "./PasswordReset.css";

function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(token ? "" : "This reset link is missing its token.");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("The passwords don’t match.");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post("/reset-password", { token, new_password: password });
      setMessage(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.detail || "Couldn’t reset the password. Request a new link and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-shell password-reset-page">
      <section className="password-reset-card surface">
        <p className="eyebrow">Account recovery</p>
        <h1>Choose a new password</h1>
        <p>Reset links expire after 30 minutes and can only be used once.</p>
        <form onSubmit={submit}>
          <label htmlFor="new-password">New password</label>
          <input id="new-password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
          <label htmlFor="confirm-password">Confirm password</label>
          <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="reset-success" role="status">{message}</p>}
          <button className="button" type="submit" disabled={loading || !token || Boolean(message)}>{loading ? "Updating…" : "Update password"}</button>
        </form>
        <Link to="/login">Back to login</Link>
      </section>
    </main>
  );
}

export default ResetPassword;
