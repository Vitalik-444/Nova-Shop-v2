import { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import { submitFeedback } from "../api";

export default function FeedbackView() {
  const { t, user, showToast } = useApp();
  const [fullName, setFullName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(prev => prev || user.name || "");
      setEmail(prev => prev || user.email || "");
    }
  }, [user]);

  const onSubmit = async event => {
    event.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedComment = comment.trim();

    if (!trimmedName || !trimmedEmail || !trimmedComment) {
      showToast(t("fillRequiredFields"), "error");
      return;
    }

    setSubmitting(true);
    const result = await submitFeedback({
      fullName: trimmedName,
      email: trimmedEmail,
      comment: trimmedComment
    });
    setSubmitting(false);

    if (result && result.success) {
      showToast(t("feedbackSent"));
      setComment("");
    } else {
      showToast((result && result.message) || t("feedbackError"), "error");
    }
  };

  return (
    <div className="settings-card">
      <h3>
        <i className="fa-solid fa-comment-dots"></i> {t("feedbackFormTitle")}
      </h3>
      <p style={{ color: "var(--gray)", fontSize: "14px", marginBottom: "20px" }}>
        {t("feedbackFormDesc")}
      </p>

      <form onSubmit={onSubmit}>
        <div className="admin-modal-row admin-modal-row-2col settings-form-row">
          <div className="settings-field">
            <label htmlFor="feedback-full-name">{t("feedbackFullName")} *</label>
            <input
              id="feedback-full-name"
              type="text"
              placeholder={t("feedbackFullNamePlaceholder")}
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              maxLength={150}
              required
            />
          </div>

          <div className="settings-field">
            <label htmlFor="feedback-email">{t("feedbackEmail")} *</label>
            <input
              id="feedback-email"
              type="email"
              placeholder={t("feedbackEmailPlaceholder")}
              value={email}
              onChange={e => setEmail(e.target.value)}
              maxLength={200}
              required
            />
          </div>
        </div>

        <div className="settings-field" style={{ marginBottom: "16px" }}>
          <label htmlFor="feedback-comment">{t("feedbackComment")} *</label>
          <textarea
            id="feedback-comment"
            rows={5}
            placeholder={t("feedbackCommentPlaceholder")}
            value={comment}
            onChange={e => setComment(e.target.value)}
            maxLength={2000}
            required
          />
        </div>

        <div className="settings-form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <i className="fa-solid fa-paper-plane" style={{ marginRight: "8px" }}></i>
            {submitting ? t("loading") : t("feedbackSend")}
          </button>
        </div>
      </form>
    </div>
  );
}
