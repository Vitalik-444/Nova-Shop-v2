import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { resetPassword } from "../api";

export default function ResetPassword() {
  const { t, showToast, withLoader } = useApp();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);

  const onSubmit = async event => {
    event.preventDefault();
    if (password.length < 8) {
      showToast(t("minResetPassword"), "error");
      return;
    }
    if (password !== confirm) {
      showToast(t("passwordsMismatch"), "error");
      return;
    }
    const result = await withLoader(() => resetPassword(token, password));
    if (!result.success) {
      showToast(result.message || t("resetLinkInvalid"), "error");
      return;
    }
    setDone(true);
  };

  if (done) {
    return (
      <section className="section"><div className="container"><div className="auth-wrapper">
        <div className="auth-form" role="status">
          <h1 className="title">{t("resetPasswordTitle")}</h1>
          <p>{t("passwordResetSuccess")}</p>
          <button className="btn auth-btn" onClick={() => navigate("/login")}>{t("loginAction")}</button>
        </div>
      </div></div></section>
    );
  }

  return (
    <section className="section">
      <div className="container">
        <div className="auth-wrapper">
          <form className="auth-form" onSubmit={onSubmit}>
            <h1 className="title">{t("resetPasswordTitle")}</h1>
            {!token ? <p role="alert">{t("resetLinkInvalid")}</p> : <>
              <div className="form-group">
                <label htmlFor="new-password">{t("newPassword")}</label>
                <input id="new-password" type="password" className="input" autoComplete="new-password" minLength={8} maxLength={72} value={password} onChange={event => setPassword(event.target.value)} required />
              </div>
              <div className="form-group">
                <label htmlFor="confirm-password">{t("repeatPassword")}</label>
                <input id="confirm-password" type="password" className="input" autoComplete="new-password" minLength={8} maxLength={72} value={confirm} onChange={event => setConfirm(event.target.value)} required />
              </div>
              <button className="btn auth-btn">{t("saveNewPassword")}</button>
            </>}
            <p className="auth-link"><Link to="/login">{t("loginAction")}</Link></p>
          </form>
        </div>
      </div>
    </section>
  );
}
