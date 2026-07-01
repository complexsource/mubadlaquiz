"use client";

import { Check, Copy, Loader2, Trophy, X } from "lucide-react";
import type { InputHTMLAttributes } from "react";
import { useEffect, useMemo, useState } from "react";

type Content = {
  title: string;
  body: string;
  ctaPrimary?: string | null;
  ctaSecondary?: string | null;
};

type Question = {
  id: string;
  prompt: string;
  helperText?: string | null;
  order: number;
  options: Array<{ id: string; label: string; value: string; order: number }>;
};

type SurveyQuestion = {
  id: string;
  prompt: string;
  type: string;
  options: unknown;
  order: number;
};

type Bootstrap = {
  content: Record<string, Content>;
  questions: Question[];
  surveyQuestions: SurveyQuestion[];
};

type Step = "start" | "details" | "privacy" | "quiz" | "feedback" | "score" | "survey" | "final";

type Result = {
  correctAnswers: number;
  totalQuestions: number;
  scorePercent: number;
  tierLabel: string;
  tierDescription: string;
  couponCode?: string | null;
};

const defaultContent: Record<string, Content> = {
  start: {
    title: "Mubadala DC Open Trivia",
    body: "Step onto the court and test your tennis knowledge for a chance to unlock a reward.",
    ctaPrimary: "Begin Game"
  },
  privacy: {
    title: "Privacy Consent",
    body: "We will use your details and quiz responses to administer this trivia experience, issue rewards, and understand event engagement.",
    ctaPrimary: "I Accept"
  },
  final: {
    title: "Your code is ready",
    body: "Use this code during the eligible reward window.",
    ctaPrimary: "Copy Code"
  }
};

function contentFor(bootstrap: Bootstrap | null, key: string) {
  return bootstrap?.content[key] ?? defaultContent[key];
}

function surveyOptions(question: SurveyQuestion) {
  return Array.isArray(question.options) && question.options.every((item) => typeof item === "string")
    ? question.options
    : [];
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error ?? "Something went wrong");
  }
  return payload as T;
}

export function QuizApp() {
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null);
  const [step, setStep] = useState<Step>("start");
  const [sessionId, setSessionId] = useState("");
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [details, setDetails] = useState({ firstName: "", lastName: "", email: "" });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [accepted, setAccepted] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState("");
  const [feedback, setFeedback] = useState<{ correct: boolean; label: string } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [surveyAnswers, setSurveyAnswers] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/quiz/bootstrap")
      .then((response) => response.json())
      .then((payload) => setBootstrap(payload))
      .catch(() => setError("Unable to load quiz content. Please refresh and try again."))
      .finally(() => setLoading(false));
  }, []);

  const questions = bootstrap?.questions ?? [];
  const currentQuestion = questions[questionIndex];
  const progress = useMemo(() => {
    if (step === "quiz" || step === "feedback") {
      return questions.length ? Math.round(((questionIndex + 1) / questions.length) * 100) : 0;
    }
    if (step === "score") return 82;
    if (step === "survey") return 92;
    if (step === "final") return 100;
    return 10;
  }, [questionIndex, questions.length, step]);

  async function submitDetails() {
    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      const payload = await postJson<{ userId: string; sessionId: string }>("/api/quiz/user", details);
      setUserId(payload.userId);
      setSessionId(payload.sessionId);
      setStep("privacy");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Please check your details.";
      try {
        const parsed = JSON.parse(message) as Record<string, string>;
        setFieldErrors(parsed);
      } catch {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitConsent() {
    setBusy(true);
    setError("");
    try {
      await postJson("/api/quiz/consent", { sessionId, userId, accepted });
      setStep("quiz");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please accept the consent to continue.");
    } finally {
      setBusy(false);
    }
  }

  async function submitAnswer() {
    if (!currentQuestion || !selectedOptionId) return;
    setBusy(true);
    setError("");
    try {
      const payload = await postJson<{ isCorrect: boolean; selectedAnswer: string }>("/api/quiz/answer", {
        sessionId,
        userId,
        questionId: currentQuestion.id,
        optionId: selectedOptionId
      });
      setFeedback({ correct: payload.isCorrect, label: payload.selectedAnswer });
      setStep("feedback");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save your answer.");
    } finally {
      setBusy(false);
    }
  }

  async function nextQuestion() {
    setSelectedOptionId("");
    setFeedback(null);
    if (questionIndex + 1 < questions.length) {
      setQuestionIndex((value) => value + 1);
      setStep("quiz");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payload = await postJson<Result>("/api/quiz/finish", { sessionId, userId });
      setResult(payload);
      setStep("score");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to calculate your score.");
    } finally {
      setBusy(false);
    }
  }

  async function submitSurvey() {
    const answers = (bootstrap?.surveyQuestions ?? []).map((question) => ({
      questionId: question.id,
      value: surveyAnswers[question.id] ?? ""
    }));
    setBusy(true);
    setError("");
    try {
      await postJson("/api/quiz/survey", { sessionId, userId, answers });
      setStep("final");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please answer every survey question.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    if (!result?.couponCode) return;
    await navigator.clipboard.writeText(result.couponCode);
    setCopied(true);
    await postJson("/api/quiz/coupon-copied", { sessionId, userId });
  }

  if (loading) {
    return (
      <QuizFrame progress={0}>
        <div className="quiz-loading">
          <Loader2 className="quiz-spinner" />
          Loading quiz
        </div>
      </QuizFrame>
    );
  }

  const privacyContent = contentFor(bootstrap, "privacy");
  const finalContent = contentFor(bootstrap, "final");

  return (
    <QuizFrame progress={progress}>
      {error ? (
        <div className="quiz-error">{error}</div>
      ) : null}

      {step === "start" ? (
        <section className="quiz-start-screen">
          <div className="quiz-brand-mark" aria-label="Mubadala">
            <div className="quiz-brand-orbit" aria-hidden />
            <p>MUBADALA</p>
          </div>
          <div className="quiz-hero-copy">
            <h1>
              <span>SERVING UP</span>
              <strong>GLOBAL RETURNS</strong>
            </h1>
          </div>
          <div className="quiz-start-intro">
            <h2>Mubadala Trivia Challenge</h2>
            <p>Put your knowledge to the test while you wait!</p>
            <p>Take our quick trivia challenge to learn more about Mubadala&apos;s global impact.</p>
          </div>
          <div className="quiz-start-card">
            <h3>STEP UP TO THE CHALLENGE!</h3>
            <p>Discover how we&apos;re serving up global returns.</p>
            <button className="quiz-primary-action" onClick={() => setStep("details")}>
              START
            </button>
          </div>
          <button className="quiz-terms-button" type="button">
            TERMS &amp; CONDITIONS
          </button>
        </section>
      ) : null}

      {step === "details" ? (
        <section className="quiz-screen quiz-scroll-screen">
          <ScreenTitle kicker="Player Details" title="Before you serve" body="Enter your details so we can save your score and issue your code." />
          <div className="quiz-form-stack">
            <QuizTextField
              label="First name"
              value={details.firstName}
              error={fieldErrors.firstName}
              onChange={(event) => setDetails((value) => ({ ...value, firstName: event.target.value }))}
            />
            <QuizTextField
              label="Last name"
              value={details.lastName}
              error={fieldErrors.lastName}
              onChange={(event) => setDetails((value) => ({ ...value, lastName: event.target.value }))}
            />
            <QuizTextField
              label="Email address"
              type="email"
              value={details.email}
              error={fieldErrors.email}
              onChange={(event) => setDetails((value) => ({ ...value, email: event.target.value }))}
            />
            <button className="quiz-action-primary" disabled={busy} onClick={submitDetails}>
              {busy ? <Loader2 className="quiz-button-spinner" /> : null}
              Continue
            </button>
          </div>
        </section>
      ) : null}

      {step === "privacy" ? (
        <section className="quiz-screen quiz-scroll-screen">
          <ScreenTitle kicker="Consent" title={privacyContent.title} body={privacyContent.body} />
          <label className="quiz-consent-card">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
              className="quiz-checkbox"
            />
            <span>
              I agree to participate in this trivia experience and consent to the processing of my quiz, survey, and reward details.
            </span>
          </label>
          <button className="quiz-action-primary quiz-action-spaced" disabled={busy || !accepted} onClick={submitConsent}>
            {busy ? <Loader2 className="quiz-button-spinner" /> : null}
            {privacyContent.ctaPrimary ?? "I Accept"}
          </button>
        </section>
      ) : null}

      {step === "quiz" && currentQuestion ? (
        <section className="quiz-screen quiz-scroll-screen">
          <ScreenTitle
            kicker={`Question ${questionIndex + 1} of ${questions.length}`}
            title={currentQuestion.prompt}
            body={currentQuestion.helperText ?? "Choose one answer, then lock it in."}
          />
          <div className="quiz-option-grid">
            {currentQuestion.options.map((option) => (
              <button
                key={option.id}
                className={`quiz-option ${
                  selectedOptionId === option.id
                    ? "quiz-option-selected"
                    : ""
                }`}
                onClick={() => setSelectedOptionId(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button className="quiz-action-primary quiz-action-spaced" disabled={busy || !selectedOptionId} onClick={submitAnswer}>
            {busy ? <Loader2 className="quiz-button-spinner" /> : null}
            Submit Answer
          </button>
        </section>
      ) : null}

      {step === "feedback" && feedback ? (
        <section className="quiz-screen quiz-feedback-screen">
          <div className={`quiz-feedback-badge ${feedback.correct ? "quiz-feedback-correct" : "quiz-feedback-incorrect"}`}>
            {feedback.correct ? <Check className="quiz-feedback-icon" /> : <X className="quiz-feedback-icon" />}
          </div>
          <h2 className="quiz-feedback-title">{feedback.correct ? "Correct" : "Not quite"}</h2>
          <p className="quiz-feedback-body">You selected {feedback.label}.</p>
          <button className="quiz-action-primary quiz-action-spaced" disabled={busy} onClick={nextQuestion}>
            {busy ? <Loader2 className="quiz-button-spinner" /> : null}
            {questionIndex + 1 < questions.length ? "Next Question" : "See My Score"}
          </button>
        </section>
      ) : null}

      {step === "score" && result ? (
        <section className="quiz-screen quiz-scroll-screen quiz-score-screen">
          <Trophy className="quiz-score-icon" />
          <h2 className="quiz-score-title">{result.tierLabel}</h2>
          <p className="quiz-score-copy">{result.tierDescription}</p>
          <div className="quiz-score-grid">
            <ScoreTile label="Score" value={`${result.correctAnswers}/${result.totalQuestions}`} />
            <ScoreTile label="Accuracy" value={`${result.scorePercent}%`} />
            <ScoreTile label="Reward" value={result.couponCode ? "Ready" : "Waitlist"} />
          </div>
          <div className="quiz-action-row">
            <button className="quiz-action-secondary" onClick={() => setStep("survey")}>
              Start Exploring
            </button>
            <button className="quiz-action-primary" onClick={() => setStep("survey")}>
              Get My Code
            </button>
          </div>
        </section>
      ) : null}

      {step === "survey" ? (
        <section className="quiz-screen quiz-scroll-screen">
          <ScreenTitle kicker="Almost there" title="Tell us about your visit" body="Answer these quick questions to reveal your code." />
          <div className="quiz-form-stack">
            {(bootstrap?.surveyQuestions ?? []).map((question) => (
              <div key={question.id} className="quiz-survey-card">
                <span className="quiz-survey-prompt">{question.prompt}</span>
                {surveyOptions(question).length ? (
                  <div className="quiz-survey-options">
                    {surveyOptions(question).map((option) => (
                      <button
                        key={option}
                        type="button"
                        className={`quiz-choice ${
                          surveyAnswers[question.id] === option
                            ? "quiz-choice-selected"
                            : ""
                        }`}
                        onClick={() => setSurveyAnswers((value) => ({ ...value, [question.id]: option }))}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input
                    className="quiz-text-input"
                    value={surveyAnswers[question.id] ?? ""}
                    onChange={(event) =>
                      setSurveyAnswers((value) => ({
                        ...value,
                        [question.id]: event.target.value
                      }))
                    }
                  />
                )}
              </div>
            ))}
          </div>
          <button className="quiz-action-primary quiz-action-spaced" disabled={busy} onClick={submitSurvey}>
            {busy ? <Loader2 className="quiz-button-spinner" /> : null}
            Reveal Code
          </button>
        </section>
      ) : null}

      {step === "final" && result ? (
        <section className="quiz-screen quiz-final-screen">
          <ScreenTitle kicker="Reward" title={finalContent.title} body={finalContent.body} />
          <div className="quiz-code-box">
            {result.couponCode ?? "NO-CODES-LEFT"}
          </div>
          <button className="quiz-action-primary quiz-action-spaced" disabled={!result.couponCode} onClick={copyCode}>
            <Copy className="quiz-button-icon" />
            {copied ? "Copied" : finalContent.ctaPrimary ?? "Copy Code"}
          </button>
        </section>
      ) : null}
    </QuizFrame>
  );
}

function QuizFrame({ children, progress }: { children: React.ReactNode; progress: number }) {
  return (
    <main className="quiz-viewport">
      <div className="quiz-device">
        <div className="quiz-device-bg" aria-hidden />
        {progress > 10 ? (
          <div className="quiz-progress" aria-hidden>
            <div style={{ width: `${progress}%` }} />
          </div>
        ) : null}
        <div className="quiz-device-content">{children}</div>
      </div>
    </main>
  );
}

function ScreenTitle({ kicker, title, body }: { kicker: string; title: string; body: string }) {
  return (
    <div className="quiz-screen-title">
      <p>{kicker}</p>
      <h2>{title}</h2>
      <span>{body}</span>
    </div>
  );
}

function QuizTextField({
  label,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <label className="quiz-field">
      <span>{label}</span>
      <input className={error ? "quiz-text-input quiz-text-input-error" : "quiz-text-input"} {...props} />
      {error ? <em>{error}</em> : null}
    </label>
  );
}

function ScoreTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="quiz-score-tile">
      <p>{label}</p>
      <strong>{value}</strong>
    </div>
  );
}
