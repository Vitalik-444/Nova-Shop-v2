import { useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { requestPasswordReset } from "../api";

export default function ForgotPassword() {
  const { t, showToast, withLoader } = useApp();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const onSubmit = async event => {
    event.preventDefault();
    const result = await withLoader(() => requestPasswordReset(email.trim().toLowerCase()));
    if (result.success) setSubmitted(true);
    else showToast(result.message || t("networkErrorAgain"), "error");
  };

  return (
    <section className="section">
      <div className="container">
        <div className="auth-wrapper">
          {submitted ? (
            <div className="auth-form" role="status">
              <h1 className="title">{t("forgotPasswordTitle")}</h1>
              <p>{t("resetEmailSent")}</p>
              <p className="auth-link"><Link to="/login">{t("loginAction")}</Link></p>
            </div>
          ) : (
            <form className="auth-form" onSubmit={onSubmit}>
              <h1 className="title">{t("forgotPasswordTitle")}</h1>
              <p>{t("forgotPasswordHelp")}</p>
              <div className="form-group">
                <label htmlFor="reset-email">Email</label>
                <input
                  id="reset-email"
                  type="email"
                  className="input"
                  autoComplete="email"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  required
                />
              </div>
              <button className="btn auth-btn">{t("sendResetLink")}</button>
              <p className="auth-link"><Link to="/login">{t("loginAction")}</Link></p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
