import { useEffect, useState } from "react";
import { BarChart3, Brain, CheckCircle2, Download, Play, Shield, Sparkles, Trash2, Trophy, AlertTriangle } from "lucide-react";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";

export default function LearningHubPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [profile, setProfile] = useState(null);
  const [quiz, setQuiz] = useState(null);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [quizFeedback, setQuizFeedback] = useState({});
  const [evalRun, setEvalRun] = useState(null);
  const [runningEval, setRunningEval] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [profRes, quizRes, evalRes] = await Promise.all([
        api.get("/learner/profile"),
        api.get("/learner/quiz"),
        api.get("/eval/latest"),
      ]);
      setProfile(profRes.data);
      setQuiz(quizRes.data);
      setEvalRun(evalRes.data?.latest || null);
    } catch (err) {
      console.error("Failed to load Learning Hub:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAnswerSelect = async (question, option) => {
    if (quizFeedback[question.id]) return; // Already answered this question
    const isCorrect = option === question.correctAnswer;
    setSelectedAnswers((prev) => ({ ...prev, [question.id]: option }));
    setQuizFeedback((prev) => ({
      ...prev,
      [question.id]: {
        isCorrect,
        explanation: question.explanation,
        correctAnswer: question.correctAnswer,
      },
    }));

    try {
      await api.post("/learner/practice-event", {
        eventId: `quiz_${question.id}_${Date.now()}`,
        xpDelta: isCorrect ? 20 : 5,
        isCorrect,
        mistake: isCorrect
          ? null
          : {
              topic: question.topic,
              originalText: `${question.question} -> ${option}`,
              correctedText: question.correctAnswer,
              explanation: question.explanation,
            },
      });
      const profRes = await api.get("/learner/profile");
      setProfile(profRes.data);
    } catch (err) {
      console.error("Failed to record quiz answer:", err);
    }
  };

  const handleRunEvaluation = async () => {
    setRunningEval(true);
    try {
      const res = await api.post("/eval/run");
      setEvalRun(res.data);
    } catch (err) {
      alert(err.response?.data?.message || "Evaluation run failed");
    } finally {
      setRunningEval(false);
    }
  };

  const handleExportData = async () => {
    try {
      const res = await api.get("/learner/export");
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `kynara-learning-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to export learning data");
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm("Clear all your learning history, mistakes, XP, and chat threads?")) return;
    try {
      await api.delete("/learner/history");
      await loadAll();
      alert("Learning history cleared.");
    } catch (err) {
      alert("Failed to clear history");
    }
  };

  const cardCls = `rounded-2xl border p-5 ${
    isDark ? "bg-white/[0.03] border-white/10" : "bg-white border-black/10 shadow-sm"
  }`;

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-sm opacity-70">
        Loading AI Learning & Evaluation Hub...
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Brain className="text-indigo-500" size={24} />
            AI Learning & Evaluation Hub
          </h1>
          <p className="text-sm opacity-70 mt-1">
            Personalized progress, adaptive quizzes, RAG + Agent evaluation metrics, and privacy controls.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportData}
            className="px-3 py-2 rounded-xl text-xs font-semibold border border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10 flex items-center gap-1.5"
          >
            <Download size={14} /> Export Data
          </button>
          <button
            onClick={handleClearHistory}
            className="px-3 py-2 rounded-xl text-xs font-semibold border border-red-500/30 text-red-400 hover:bg-red-500/10 flex items-center gap-1.5"
          >
            <Trash2 size={14} /> Clear History
          </button>
        </div>
      </div>

      {/* Learner Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className={cardCls}>
          <div className="text-xs opacity-60 uppercase">XP & Level</div>
          <div className="text-2xl font-bold mt-1 flex items-center gap-2">
            <Trophy size={20} className="text-amber-400" />
            {profile?.xp || 0} XP
          </div>
          <div className="text-xs opacity-70 mt-1">{profile?.level || "Beginner"} ({profile?.recommendedDifficulty})</div>
        </div>
        <div className={cardCls}>
          <div className="text-xs opacity-60 uppercase">Streak & Daily Goal</div>
          <div className="text-2xl font-bold mt-1">{profile?.streak || 0} Days</div>
          <div className="text-xs opacity-70 mt-1">
            Today: {profile?.completedToday || 0} / {profile?.dailyGoal || 5}
          </div>
        </div>
        <div className={cardCls}>
          <div className="text-xs opacity-60 uppercase">Accuracy</div>
          <div className="text-2xl font-bold mt-1">{profile?.accuracyRate || 0}%</div>
          <div className="text-xs opacity-70 mt-1">From answered exercises</div>
        </div>
        <div className={cardCls}>
          <div className="text-xs opacity-60 uppercase">Top Weak Topic</div>
          <div className="text-lg font-bold mt-1 capitalize">
            {profile?.topWeakTopics?.[0]?.topic || "None yet"}
          </div>
          <div className="text-xs opacity-70 mt-1">
            {profile?.topWeakTopics?.[0]?.mistakes ? `${profile.topWeakTopics[0].mistakes} mistake(s)` : "Keep practicing!"}
          </div>
        </div>
      </div>

      {/* Recommendations + Adaptive Quiz */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={cardCls}>
          <h2 className="font-semibold flex items-center gap-2 mb-3">
            <Sparkles size={18} className="text-indigo-400" />
            Personalized Recommendations
          </h2>
          <div className="space-y-3">
            {(profile?.recommendations || []).map((rec, i) => (
              <div
                key={i}
                className={`p-3 rounded-xl border text-sm ${
                  isDark ? "bg-white/[0.02] border-white/5" : "bg-gray-50 border-black/5"
                }`}
              >
                <div className="text-xs font-semibold uppercase text-indigo-400 mb-1">{rec.topic}</div>
                <p className="opacity-85">{rec.reason}</p>
              </div>
            ))}
          </div>
          {profile?.recentMistakes?.length > 0 && (
            <div className="mt-4">
              <div className="text-xs font-semibold uppercase opacity-60 mb-2">Recent Mistakes</div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {profile.recentMistakes.slice(0, 5).map((m, idx) => (
                  <div key={idx} className="text-xs p-2 rounded-lg bg-red-500/5 border border-red-500/15">
                    <span className="font-semibold uppercase text-red-400 mr-2">[{m.topic}]</span>
                    <span className="line-through opacity-60 mr-2">{m.originalText}</span>
                    <span className="text-emerald-400 font-medium">→ {m.correctedText}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className={cardCls}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold flex items-center gap-2">
              <CheckCircle2 size={18} className="text-emerald-400" />
              Adaptive Quiz ({quiz?.targetTopic || "mixed"} · {quiz?.targetDifficulty || "beginner"})
            </h2>
            <button
              onClick={async () => {
                setQuizFeedback({});
                setSelectedAnswers({});
                const res = await api.get("/learner/quiz");
                setQuiz(res.data);
              }}
              className="text-xs text-indigo-400 hover:underline"
            >
              Refresh Quiz
            </button>
          </div>
          <div className="space-y-4">
            {(quiz?.questions || []).map((q) => {
              const fb = quizFeedback[q.id];
              return (
                <div
                  key={q.id}
                  className={`p-3 rounded-xl border ${
                    isDark ? "bg-white/[0.02] border-white/5" : "bg-gray-50 border-black/5"
                  }`}
                >
                  <div className="text-sm font-medium mb-2">{q.question}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => {
                      const picked = selectedAnswers[q.id] === opt;
                      let btnCls = isDark
                        ? "bg-white/5 border-white/10 hover:border-indigo-400/50"
                        : "bg-white border-black/10 hover:border-indigo-400";
                      if (fb) {
                        if (opt === q.correctAnswer) {
                          btnCls = "bg-emerald-500/20 border-emerald-500/50 text-emerald-300";
                        } else if (picked && !fb.isCorrect) {
                          btnCls = "bg-red-500/20 border-red-500/50 text-red-300";
                        }
                      }
                      return (
                        <button
                          key={opt}
                          onClick={() => handleAnswerSelect(q, opt)}
                          className={`text-left text-xs px-3 py-2 rounded-lg border transition ${btnCls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {fb && (
                    <div className="mt-2 text-xs opacity-80">
                      <span className={fb.isCorrect ? "text-emerald-400 font-semibold" : "text-red-400 font-semibold"}>
                        {fb.isCorrect ? "Correct! +20 XP" : `Incorrect (Answer: ${fb.correctAnswer})`}
                      </span>{" "}
                      — {fb.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* AI Evaluation Dashboard */}
      <div className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-semibold flex items-center gap-2">
              <BarChart3 size={18} className="text-indigo-400" />
              AI Evaluation: Baseline Gemini vs. RAG + Agent
            </h2>
            <p className="text-xs opacity-65 mt-0.5">
              Measured from actual live evaluation runs (no fabricated metrics).
            </p>
          </div>
          <button
            onClick={handleRunEvaluation}
            disabled={runningEval}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2"
          >
            <Play size={14} />
            {runningEval ? "Running Live Evaluation..." : "Run Live Evaluation"}
          </button>
        </div>

        {!evalRun ? (
          <div className="text-sm opacity-70 py-6 text-center">
            No evaluation run recorded yet. Click <strong>Run Live Evaluation</strong> to execute the test suite and collect real metrics.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="opacity-60">Accuracy (Baseline → RAG)</div>
                <div className="text-base font-bold mt-1">
                  {evalRun.baselineAccuracy}% → <span className="text-emerald-400">{evalRun.ragAccuracy}%</span>
                </div>
                {typeof evalRun.ragAvgRubric === "number" && evalRun.ragAvgRubric > 0 && (
                  <div className="text-[11px] opacity-70 mt-0.5">
                    Rubric: {evalRun.baselineAvgRubric}/5 → {evalRun.ragAvgRubric}/5
                  </div>
                )}
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="opacity-60">Avg Latency (Base → RAG)</div>
                <div className="text-base font-bold mt-1">
                  {evalRun.baselineAvgLatencyMs}ms → {evalRun.ragAvgLatencyMs}ms
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="opacity-60">Hallucination (Base → RAG)</div>
                <div className="text-base font-bold mt-1">
                  {evalRun.baselineHallucinationRate}% → <span className="text-emerald-400">{evalRun.ragHallucinationRate}%</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="opacity-60">Citation & Retrieval</div>
                <div className="text-base font-bold mt-1">
                  {evalRun.citationRate}% cited · {evalRun.avgRetrievalScore} sim
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="opacity-60">Tool Calls & Requests</div>
                <div className="text-base font-bold mt-1">
                  {evalRun.toolCallingSuccessRate}% tools · {evalRun.successfulRequests}/{evalRun.successfulRequests + evalRun.failedRequests} ok
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 opacity-70">
                    <th className="py-2 pr-3">Case</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Level</th>
                    <th className="py-2 pr-3">Baseline</th>
                    <th className="py-2 pr-3">RAG + Agent</th>
                    <th className="py-2 pr-3">Rubric (B/R)</th>
                    <th className="py-2 pr-3">Retrieval Score</th>
                    <th className="py-2 pr-3">Citations</th>
                    <th className="py-2">Latency (ms)</th>
                  </tr>
                </thead>
                <tbody>
                  {(evalRun.caseResults || []).map((c) => (
                    <tr key={c.caseId} className="border-b border-white/5">
                      <td className="py-2 pr-3 font-mono">{c.caseId}</td>
                      <td className="py-2 pr-3">{c.category}</td>
                      <td className="py-2 pr-3 capitalize">{c.difficulty}</td>
                      <td className="py-2 pr-3">
                        <span className={c.baselinePassed ? "text-emerald-400" : "text-red-400"}>
                          {c.baselinePassed ? "PASS" : "FAIL"}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        <span className={c.ragPassed ? "text-emerald-400" : "text-red-400"}>
                          {c.ragPassed ? "PASS" : "FAIL"}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        {c.baselineRubric?.overall ?? "-"} / {c.ragRubric?.overall ?? "-"}
                      </td>
                      <td className="py-2 pr-3">{c.retrievalScore}</td>
                      <td className="py-2 pr-3">{c.citationsCount}</td>
                      <td className="py-2">{c.baselineLatencyMs} / {c.ragLatencyMs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="text-xs opacity-60 flex items-center gap-2">
        <Shield size={14} />
        <span>
          Responsible AI: Inputs are sanitized, untrusted context is isolated, PII is excluded from model prompts, and user data is strictly scoped by JWT authorization.
        </span>
      </div>
    </div>
  );
}
