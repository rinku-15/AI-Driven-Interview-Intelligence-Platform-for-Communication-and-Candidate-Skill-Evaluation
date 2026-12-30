import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  BarChart3,
  Download,
  RefreshCw,
  Target,
  Trophy,
  Video,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import { getMyInterviewSessions } from "../../api/interview";

type AnyRecord = Record<string, unknown>;

type AnalyticsSession = {
  id: string;
  date: string;
  status: string;
  interviewType: string;
  difficulty: string;
  overallScore: number | null;
  communication: number | null;
  technical: number | null;
  professionalism: number | null;
  confidence: number | null;
};

const toRecord = (value: unknown): AnyRecord => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as AnyRecord;
  }

  return {};
};

const getFirstValue = (
  source: AnyRecord,
  keys: string[]
): unknown => {
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null) {
      return source[key];
    }
  }

  return undefined;
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
};

const getScore = (
  sources: AnyRecord[],
  keys: string[]
): number | null => {
  for (const source of sources) {
    const value = getFirstValue(source, keys);
    const score = toNumber(value);

    if (score !== null) {
      return score;
    }
  }

  return null;
};

const getDateLabel = (value: unknown): string => {
  if (typeof value !== "string" && typeof value !== "number") {
    return "Date unavailable";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const normalizeSession = (
  item: unknown,
  index: number
): AnalyticsSession => {
  const session = toRecord(item);

  const evaluation = toRecord(
    getFirstValue(session, [
      "evaluation",
      "evaluation_result",
      "result",
      "assessment",
    ])
  );

  const scores = toRecord(
    getFirstValue(evaluation, [
      "scores",
      "category_scores",
      "score_breakdown",
    ])
  );

  const scoreSources = [evaluation, scores, session];

  const overallScore = getScore(scoreSources, [
    "overall_score",
    "overallScore",
    "total_score",
    "totalScore",
    "score",
  ]);

  const communication = getScore(scoreSources, [
    "communication_score",
    "communicationScore",
    "communication",
  ]);

  const technical = getScore(scoreSources, [
    "technical_relevance_score",
    "technical_score",
    "technicalRelevance",
    "technical_relevance",
  ]);

  const professionalism = getScore(scoreSources, [
    "professionalism_score",
    "professionalismScore",
    "professionalism",
  ]);

  const confidence = getScore(scoreSources, [
    "confidence_score",
    "confidenceScore",
    "confidence",
  ]);

  const rawDate = getFirstValue(session, [
    "completed_at",
    "completedAt",
    "created_at",
    "createdAt",
    "date",
  ]);

  const rawStatus = getFirstValue(session, [
    "status",
    "session_status",
  ]);

  const rawType = getFirstValue(session, [
    "interview_type",
    "interviewType",
    "type",
  ]);

  const rawDifficulty = getFirstValue(session, [
    "difficulty",
    "difficulty_level",
  ]);

  return {
    id: String(
      getFirstValue(session, ["id", "session_id", "sessionId"]) ??
        `session-${index + 1}`
    ),
    date: getDateLabel(rawDate),
    status: String(rawStatus ?? "unknown").toLowerCase(),
    interviewType: String(rawType ?? "General"),
    difficulty: String(rawDifficulty ?? "Not specified"),
    overallScore,
    communication,
    technical,
    professionalism,
    confidence,
  };
};

const isCompleted = (session: AnalyticsSession): boolean => {
  return (
    ["completed", "complete", "evaluated"].includes(session.status) &&
    session.overallScore !== null
  );
};

const average = (values: number[]): number | null => {
  if (values.length === 0) return null;

  return (
    values.reduce((total, value) => total + value, 0) /
    values.length
  );
};

const formatScore = (score: number | null): string => {
  return score === null ? "—" : `${score.toFixed(1)}%`;
};

function CandidateAnalytics() {
  const [sessions, setSessions] = useState<AnalyticsSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchAnalytics = async () => {
    setLoading(true);
    setError("");

    try {
      const response: unknown = await getMyInterviewSessions();

      let sessionList: unknown[] = [];

      if (Array.isArray(response)) {
        sessionList = response;
      } else {
        const responseObject = toRecord(response);

        const possibleList = getFirstValue(responseObject, [
          "sessions",
          "items",
          "results",
          "data",
        ]);

        if (Array.isArray(possibleList)) {
          sessionList = possibleList;
        } else {
          const dataObject = toRecord(possibleList);
          const nestedList = getFirstValue(dataObject, [
            "sessions",
            "items",
            "results",
          ]);

          if (Array.isArray(nestedList)) {
            sessionList = nestedList;
          }
        }
      }

      setSessions(sessionList.map(normalizeSession));
    } catch (err) {
      console.error("Unable to load candidate analytics:", err);
      setError(
        "Unable to load your interview analytics. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const completedSessions = useMemo(
    () => sessions.filter(isCompleted),
    [sessions]
  );

  const overallScores = completedSessions
    .map((session) => session.overallScore)
    .filter((score): score is number => score !== null);

  const averageScore = average(overallScores);

  const bestScore =
    overallScores.length > 0 ? Math.max(...overallScores) : null;

  const categoryData = useMemo(() => {
    const categories = [
      {
        name: "Communication",
        key: "communication" as const,
      },
      {
        name: "Technical Relevance",
        key: "technical" as const,
      },
      {
        name: "Professionalism",
        key: "professionalism" as const,
      },
      {
        name: "Confidence",
        key: "confidence" as const,
      },
    ];

    return categories
      .map((category) => {
        const values = completedSessions
          .map((session) => session[category.key])
          .filter((score): score is number => score !== null);

        return {
          category: category.name,
          score: average(values),
        };
      })
      .filter(
        (item): item is { category: string; score: number } =>
          item.score !== null
      );
  }, [completedSessions]);

  const progressionData = useMemo(() => {
    return [...completedSessions]
      .reverse()
      .map((session, index) => ({
        interview: `Interview ${index + 1}`,
        score: session.overallScore,
        date: session.date,
      }))
      .filter(
        (item): item is {
          interview: string;
          score: number;
          date: string;
        } => item.score !== null
      );
  }, [completedSessions]);

  const handleDownloadCSV = () => {
    if (completedSessions.length === 0) return;

    const headers = [
      "Interview ID",
      "Date",
      "Interview Type",
      "Difficulty",
      "Overall Score",
      "Communication",
      "Technical Relevance",
      "Professionalism",
      "Confidence",
    ];

    const rows = completedSessions.map((session) => [
      session.id,
      session.date,
      session.interviewType,
      session.difficulty,
      session.overallScore ?? "",
      session.communication ?? "",
      session.technical ?? "",
      session.professionalism ?? "",
      session.confidence ?? "",
    ]);

    const csvContent = [
      headers,
      ...rows,
    ]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "candidate-interview-analytics.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 sm:px-8 py-5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              to="/candidate/dashboard"
              className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-teal-700 mb-3"
            >
              <ArrowLeft size={16} />
              Back to Dashboard
            </Link>

            <h1 className="text-2xl font-bold text-[#172554]">
              Performance Analytics
            </h1>

            <p className="text-sm text-gray-500 mt-1">
              Track your interview performance and progress.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchAnalytics}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              onClick={handleDownloadCSV}
              disabled={completedSessions.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download size={16} />
              Export CSV
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-8">
        {loading ? (
          <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
            <RefreshCw
              size={32}
              className="animate-spin text-teal-700 mx-auto"
            />
            <p className="text-gray-500 mt-4">
              Loading your analytics...
            </p>
          </div>
        ) : error ? (
          <div className="bg-white rounded-xl border border-red-100 p-8 text-center">
            <p className="text-red-600 font-medium">{error}</p>

            <button
              onClick={fetchAnalytics}
              className="mt-4 px-5 py-2 rounded-lg bg-teal-700 text-white hover:bg-teal-800"
            >
              Try Again
            </button>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">
                      Total Interviews
                    </p>
                    <h2 className="text-3xl font-bold text-[#172554] mt-2">
                      {sessions.length}
                    </h2>
                  </div>

                  <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center">
                    <Video className="text-blue-700" size={24} />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">
                      Completed Interviews
                    </p>
                    <h2 className="text-3xl font-bold text-[#172554] mt-2">
                      {completedSessions.length}
                    </h2>
                  </div>

                  <div className="w-12 h-12 rounded-xl bg-teal-50 flex items-center justify-center">
                    <BarChart3 className="text-teal-700" size={24} />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">
                      Average Score
                    </p>
                    <h2 className="text-3xl font-bold text-[#172554] mt-2">
                      {formatScore(averageScore)}
                    </h2>
                  </div>

                  <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center">
                    <TrendingUp className="text-purple-700" size={24} />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">
                      Best Score
                    </p>
                    <h2 className="text-3xl font-bold text-[#172554] mt-2">
                      {formatScore(bestScore)}
                    </h2>
                  </div>

                  <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center">
                    <Trophy className="text-amber-600" size={24} />
                  </div>
                </div>
              </div>
            </div>

            {/* Charts */}
            {completedSessions.length === 0 ? (
              <div className="mt-8 bg-white rounded-xl border border-gray-100 p-10 text-center">
                <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center mx-auto">
                  <Target size={30} className="text-teal-700" />
                </div>

                <h2 className="text-xl font-semibold text-[#172554] mt-4">
                  No Completed Interview Data Yet
                </h2>

                <p className="text-gray-500 mt-2 max-w-lg mx-auto">
                  Complete an interview and submit your answers to see your
                  performance analytics here.
                </p>

                <Link
                  to="/candidate/interview"
                  className="inline-flex items-center gap-2 mt-5 px-5 py-3 rounded-lg bg-teal-700 text-white hover:bg-teal-800"
                >
                  Start Mock Interview
                  <Video size={18} />
                </Link>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mt-8">
                  {/* Score Progression */}
                  <section className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
                    <h2 className="text-lg font-semibold text-[#172554]">
                      Interview Score Progression
                    </h2>

                    <p className="text-sm text-gray-500 mt-1">
                      Your overall score across completed interviews.
                    </p>

                    <div className="h-72 mt-6">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={progressionData}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                          />

                          <XAxis
                            dataKey="interview"
                            tick={{ fontSize: 12 }}
                          />

                          <YAxis
                            domain={[0, 100]}
                            tick={{ fontSize: 12 }}
                          />

                          <Tooltip
                            formatter={(value) => [
                              `${Number(value).toFixed(1)}%`,
                              "Score",
                            ]}
                            labelFormatter={(label) => label}
                          />

                          <Line
                            type="monotone"
                            dataKey="score"
                            stroke="#0F766E"
                            strokeWidth={3}
                            dot={{ r: 5 }}
                            activeDot={{ r: 7 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </section>

                  {/* Category Performance */}
                  <section className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
                    <h2 className="text-lg font-semibold text-[#172554]">
                      Category-wise Performance
                    </h2>

                    <p className="text-sm text-gray-500 mt-1">
                      Average scores in your evaluation categories.
                    </p>

                    {categoryData.length === 0 ? (
                      <div className="h-72 flex items-center justify-center text-gray-400 text-sm">
                        Category score data is not available yet.
                      </div>
                    ) : (
                      <div className="h-72 mt-6">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={categoryData}
                            layout="vertical"
                            margin={{ left: 15, right: 20 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              horizontal={false}
                            />

                            <XAxis
                              type="number"
                              domain={[0, 100]}
                              tick={{ fontSize: 12 }}
                            />

                            <YAxis
                              type="category"
                              dataKey="category"
                              width={125}
                              tick={{ fontSize: 11 }}
                            />

                            <Tooltip
                              formatter={(value) => [
                                `${Number(value).toFixed(1)}%`,
                                "Average Score",
                              ]}
                            />

                            <Bar
                              dataKey="score"
                              fill="#0F766E"
                              radius={[0, 6, 6, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </section>
                </div>

                {/* Interview History Table */}
                <section className="mt-8 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-gray-100">
                    <h2 className="text-lg font-semibold text-[#172554]">
                      Completed Interview Performance
                    </h2>

                    <p className="text-sm text-gray-500 mt-1">
                      Review your previous interview scores.
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-gray-50 text-gray-600">
                        <tr>
                          <th className="px-6 py-4 font-semibold">
                            Interview
                          </th>
                          <th className="px-6 py-4 font-semibold">
                            Date
                          </th>
                          <th className="px-6 py-4 font-semibold">
                            Type
                          </th>
                          <th className="px-6 py-4 font-semibold">
                            Difficulty
                          </th>
                          <th className="px-6 py-4 font-semibold">
                            Overall Score
                          </th>
                          <th className="px-6 py-4 font-semibold">
                            Result
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-100">
                        {completedSessions.map((session) => (
                          <tr
                            key={session.id}
                            className="hover:bg-gray-50"
                          >
                            <td className="px-6 py-4 font-medium text-[#172554]">
                              #{session.id}
                            </td>

                            <td className="px-6 py-4 text-gray-600">
                              {session.date}
                            </td>

                            <td className="px-6 py-4 text-gray-600 capitalize">
                              {session.interviewType}
                            </td>

                            <td className="px-6 py-4 text-gray-600 capitalize">
                              {session.difficulty}
                            </td>

                            <td className="px-6 py-4 font-semibold text-[#172554]">
                              {formatScore(session.overallScore)}
                            </td>

                            <td className="px-6 py-4">
                              <span
                                className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${
                                  (session.overallScore ?? 0) >= 75
                                    ? "bg-green-50 text-green-700"
                                    : (session.overallScore ?? 0) >= 60
                                    ? "bg-blue-50 text-blue-700"
                                    : (session.overallScore ?? 0) >= 40
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-red-50 text-red-700"
                                }`}
                              >
                                {(session.overallScore ?? 0) >= 90
                                  ? "Excellent"
                                  : (session.overallScore ?? 0) >= 75
                                  ? "Good"
                                  : (session.overallScore ?? 0) >= 60
                                  ? "Average"
                                  : (session.overallScore ?? 0) >= 40
                                  ? "Needs Improvement"
                                  : "Poor"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default CandidateAnalytics;