
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  FileText,
  Video,
  BrainCircuit,
  User,
  Settings,
  LogOut,
  ClipboardList,
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Target,
  TrendingUp,
  BookOpen,
  Award,
  Lightbulb,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import {
  getMyResumeSkills,
  type ResumeSkillsResponse,
} from "../../api/auth";

import {
  getMyInterviewSessions,
  type InterviewSessionResponse,
  type SkillWiseScore,
} from "../../api/interview";

interface AggregatedSkill {
  name: string;
  score: number;
  totalQuestions: number;
}

interface ResumeSkill {
  name: string;
  category: string;
}

interface InterviewTrend {
  interview: string;
  date: string;
  score: number;
  sessionId: number;
}

const getRating = (score: number) => {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 60) return "Average";
  if (score >= 40) return "Needs Improvement";
  return "Poor";
};

const getScoreColor = (score: number) => {
  if (score >= 75) return "text-green-700";
  if (score >= 60) return "text-amber-700";
  return "text-red-700";
};

const getProgressColor = (score: number) => {
  if (score >= 75) return "bg-green-500";
  if (score >= 60) return "bg-amber-500";
  return "bg-red-500";
};

const flattenResumeSkills = (
  data: ResumeSkillsResponse
): ResumeSkill[] => {
  const categories = [
    {
      name: "Programming Languages",
      skills: data.skills.programming_languages,
    },
    {
      name: "Frameworks & Libraries",
      skills: data.skills.frameworks_and_libraries,
    },
    {
      name: "Databases",
      skills: data.skills.databases,
    },
    {
      name: "Tools & Platforms",
      skills: data.skills.tools_and_platforms,
    },
    {
      name: "Core Concepts",
      skills: data.skills.core_concepts,
    },
    {
      name: "Soft Skills",
      skills: data.skills.soft_skills,
    },
    {
      name: "Other Skills",
      skills: data.skills.other_skills,
    },
  ];

  return categories.flatMap((category) =>
    (category.skills || [])
      .filter(
        (skill): skill is string =>
          typeof skill === "string" && skill.trim().length > 0
      )
      .map((skill) => ({
        name: skill.trim(),
        category: category.name,
      }))
  );
};

const getSessionDate = (session: InterviewSessionResponse) => {
  const dateValue =
    session.completed_at || session.created_at || session.started_at;

  const date = new Date(dateValue);

  return Number.isNaN(date.getTime()) ? null : date;
};

function SkillAssessment() {
  const navigate = useNavigate();

  const [resumeData, setResumeData] =
    useState<ResumeSkillsResponse | null>(null);

  const [sessions, setSessions] =
    useState<InterviewSessionResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSkillAssessment = async () => {
    setLoading(true);
    setError("");

    try {
      const [resumeResponse, sessionResponse] =
        await Promise.all([
          getMyResumeSkills(),
          getMyInterviewSessions(),
        ]);

      setResumeData(resumeResponse);
      setSessions(sessionResponse);
    } catch (err: unknown) {
      console.error("Skill assessment loading error:", err);

      setError(
        "Unable to load skill assessment data. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const [resumeResponse, sessionResponse] =
          await Promise.all([
            getMyResumeSkills(),
            getMyInterviewSessions(),
          ]);

        if (isMounted) {
          setResumeData(resumeResponse);
          setSessions(sessionResponse);
        }
      } catch (err: unknown) {
        console.error("Skill assessment loading error:", err);

        if (isMounted) {
          setError(
            "Unable to load skill assessment data. Please try again."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    navigate("/login", { replace: true });
  };

  const completedSessions = useMemo(
    () =>
      sessions
        .filter(
          (session) =>
            session.status === "completed" &&
            session.evaluation !== null
        )
        .sort((a, b) => {
          const dateA = getSessionDate(a)?.getTime() || 0;
          const dateB = getSessionDate(b)?.getTime() || 0;

          return dateA - dateB;
        }),
    [sessions]
  );

  const {
    scoreMap,
    recommendations,
    areasToImprove,
  } = useMemo(() => {
    const scores: Record<
      string,
      {
        name: string;
        weightedScore: number;
        totalQuestions: number;
      }
    > = {};

    const recommendationSet = new Set<string>();
    const improvementSet = new Set<string>();

    completedSessions.forEach((session) => {
      const evaluation = session.evaluation;

      if (!evaluation) return;

      Object.entries(
        evaluation.skill_wise_scores || {}
      ).forEach(([skillName, details]) => {
        const skillDetails = details as SkillWiseScore;
        const key = skillName.trim().toLowerCase();

        if (!key) return;

        const questionCount = Number(
          skillDetails.total_questions || 0
        );

        const skillScore = Number(skillDetails.score);

        if (
          questionCount <= 0 ||
          !Number.isFinite(skillScore)
        ) {
          return;
        }

        if (!scores[key]) {
          scores[key] = {
            name: skillName.trim(),
            weightedScore: 0,
            totalQuestions: 0,
          };
        }

        scores[key].weightedScore +=
          skillScore * questionCount;

        scores[key].totalQuestions += questionCount;
      });

      evaluation.recommendations?.forEach((item) => {
        if (item?.trim()) {
          recommendationSet.add(item.trim());
        }
      });

      evaluation.areas_to_improve?.forEach((item) => {
        if (item?.trim()) {
          improvementSet.add(item.trim());
        }
      });
    });

    return {
      scoreMap: scores,
      recommendations: [...recommendationSet],
      areasToImprove: [...improvementSet],
    };
  }, [completedSessions]);

  const resumeSkills = useMemo(
    () =>
      resumeData
        ? flattenResumeSkills(resumeData)
        : [],
    [resumeData]
  );

  const {
    assessedSkills,
    unassessedSkills,
    uniqueResumeSkills,
  } = useMemo(() => {
    const assessed: AggregatedSkill[] = [];
    const unassessed: ResumeSkill[] = [];

    const processedSkills = new Set<string>();
    const uniqueSkills: ResumeSkill[] = [];

    resumeSkills.forEach((skill) => {
      const key = skill.name.trim().toLowerCase();

      if (!key || processedSkills.has(key)) return;

      processedSkills.add(key);
      uniqueSkills.push(skill);

      const result = scoreMap[key];

      if (result && result.totalQuestions > 0) {
        assessed.push({
          name: skill.name,
          score: Math.round(
            result.weightedScore / result.totalQuestions
          ),
          totalQuestions: result.totalQuestions,
        });
      } else {
        unassessed.push(skill);
      }
    });

    // Include evaluated skills that are not in the current resume.
    Object.entries(scoreMap).forEach(([key, result]) => {
      if (
        result.totalQuestions > 0 &&
        !processedSkills.has(key)
      ) {
        assessed.push({
          name: result.name,
          score: Math.round(
            result.weightedScore / result.totalQuestions
          ),
          totalQuestions: result.totalQuestions,
        });
      }
    });

    assessed.sort((a, b) => b.score - a.score);

    return {
      assessedSkills: assessed,
      unassessedSkills: unassessed,
      uniqueResumeSkills: uniqueSkills,
    };
  }, [resumeSkills, scoreMap]);

  const averageScore =
    assessedSkills.length > 0
      ? Math.round(
          assessedSkills.reduce(
            (sum, skill) => sum + skill.score,
            0
          ) / assessedSkills.length
        )
      : 0;

  const weakestSkills = [...assessedSkills]
    .filter((skill) => skill.score < 75)
    .sort((a, b) => a.score - b.score);

  const interviewTrends: InterviewTrend[] =
    completedSessions
      .map((session, index) => {
        const date = getSessionDate(session);
        const score = Number(
          session.evaluation?.overall_score
        );

        if (
          !date ||
          !Number.isFinite(score)
        ) {
          return null;
        }

        return {
          interview: `Interview ${index + 1}`,
          date: date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
          }),
          score,
          sessionId: session.id,
        };
      })
      .filter(
        (item): item is InterviewTrend => item !== null
      );

  const completedInterviews = completedSessions.length;

  const assessedQuestionCount = assessedSkills.reduce(
    (sum, skill) => sum + skill.totalQuestions,
    0
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Sidebar */}
      <aside className="w-64 bg-[#172554] text-white hidden md:flex flex-col shrink-0">
        <div className="p-6 flex items-center gap-3 border-b border-white/10">
          <BrainCircuit size={30} className="text-teal-400" />
          <h1 className="text-xl font-bold">
            SmartHire <span className="text-teal-400">AI</span>
          </h1>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <Link
            to="/candidate/dashboard"
            className="flex items-center gap-3 p-3 rounded-lg text-gray-300 hover:bg-white/10"
          >
            <LayoutDashboard size={20} />
            Dashboard
          </Link>

          <Link
            to="/candidate/resume"
            className="flex items-center gap-3 p-3 rounded-lg text-gray-300 hover:bg-white/10"
          >
            <FileText size={20} />
            My Resume
          </Link>

          <Link
            to="/candidate/interview"
            className="flex items-center gap-3 p-3 rounded-lg text-gray-300 hover:bg-white/10"
          >
            <Video size={20} />
            Mock Interviews
          </Link>

          <Link
            to="/candidate/interview/history"
            className="flex items-center gap-3 p-3 rounded-lg text-gray-300 hover:bg-white/10"
          >
            <ClipboardList size={20} />
            Interview History
          </Link>

          <Link
            to="/candidate/skill-assessment"
            className="flex items-center gap-3 p-3 rounded-lg bg-teal-700 text-white"
          >
            <BrainCircuit size={20} />
            Skill Assessment
          </Link>

          <Link
            to="/profile"
            className="flex items-center gap-3 p-3 rounded-lg text-gray-300 hover:bg-white/10"
          >
            <User size={20} />
            My Profile
          </Link>

          <Link
            to="/settings"
            className="flex items-center gap-3 p-3 rounded-lg text-gray-300 hover:bg-white/10"
          >
            <Settings size={20} />
            Settings
          </Link>
        </nav>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 p-3 text-gray-300 hover:text-white hover:bg-white/10 rounded-lg w-full"
          >
            <LogOut size={20} />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <header className="bg-white border-b border-gray-200 px-6 py-5">
          <h2 className="text-xl font-bold text-[#172554]">
            Skill Assessment
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Track your skills and identify areas for improvement.
          </p>
        </header>

        <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto">
          <Link
            to="/candidate/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 hover:text-teal-900 mb-6"
          >
            <ArrowLeft size={17} />
            Back to Dashboard
          </Link>

          <div className="mb-8">
            <h1 className="text-2xl font-bold text-[#172554]">
              My Skill Assessment
            </h1>
            <p className="text-gray-500 mt-2">
              Understand your performance based on your resume
              skills and completed AI interviews.
            </p>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border p-12 text-center">
              <Loader2
                className="animate-spin text-teal-700 mx-auto mb-3"
                size={32}
              />
              <p className="text-gray-600">
                Loading your skill assessment...
              </p>
            </div>
          ) : error ? (
            <div className="bg-white rounded-2xl border p-8 text-center">
              <AlertCircle
                className="text-red-500 mx-auto mb-3"
                size={32}
              />
              <p className="text-gray-700 mb-4">{error}</p>
              <button
                onClick={loadSkillAssessment}
                className="bg-teal-700 text-white px-5 py-2 rounded-lg"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {/* Overview Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
                <div className="bg-white border rounded-xl p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-500">
                      Resume Skills
                    </p>
                    <BookOpen className="text-blue-600" />
                  </div>
                  <h2 className="text-3xl font-bold text-[#172554] mt-3">
                    {uniqueResumeSkills.length}
                  </h2>
                  <p className="text-xs text-gray-500 mt-1">
                    Unique skills extracted from your resume
                  </p>
                </div>

                <div className="bg-white border rounded-xl p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-500">
                      Assessed Skills
                    </p>
                    <CheckCircle2 className="text-green-600" />
                  </div>
                  <h2 className="text-3xl font-bold text-[#172554] mt-3">
                    {assessedSkills.length}
                  </h2>
                  <p className="text-xs text-gray-500 mt-1">
                    Evaluated through interviews
                  </p>
                </div>

                <div className="bg-white border rounded-xl p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-500">
                      Not Yet Assessed
                    </p>
                    <Target className="text-amber-600" />
                  </div>
                  <h2 className="text-3xl font-bold text-[#172554] mt-3">
                    {unassessedSkills.length}
                  </h2>
                  <p className="text-xs text-gray-500 mt-1">
                    Skills awaiting evaluation
                  </p>
                </div>

                <div className="bg-white border rounded-xl p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-500">
                      Average Skill Score
                    </p>
                    <TrendingUp className="text-teal-600" />
                  </div>
                  <h2 className="text-3xl font-bold text-[#172554] mt-3">
                    {assessedSkills.length > 0
                      ? `${averageScore}/100`
                      : "N/A"}
                  </h2>
                  <p className="text-xs text-gray-500 mt-1">
                    Across assessed skills
                  </p>
                </div>
              </div>

              {/* Interview Performance Trend */}
              <section className="bg-white border border-gray-200 rounded-2xl p-6 mb-8">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp
                    className="text-teal-700"
                    size={23}
                  />
                  <h2 className="text-lg font-bold text-[#172554]">
                    Interview Performance Trend
                  </h2>
                </div>

                <p className="text-sm text-gray-500 mb-6">
                  Your overall AI evaluation scores across completed interviews.
                </p>

                {interviewTrends.length > 0 ? (
                  <>
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={interviewTrends}
                          margin={{
                            top: 10,
                            right: 20,
                            left: 0,
                            bottom: 5,
                          }}
                        >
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
                              `${value}/100`,
                              "Overall Score",
                            ]}
                            labelFormatter={(label) => label}
                          />

                          <Line
                            type="monotone"
                            dataKey="score"
                            name="Overall Score"
                            stroke="#0F766E"
                            strokeWidth={3}
                            dot={{
                              r: 5,
                              fill: "#0F766E",
                            }}
                            activeDot={{ r: 7 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
                      <div className="bg-slate-50 rounded-xl p-4">
                        <p className="text-sm text-gray-500">
                          Completed Evaluations
                        </p>
                        <p className="text-2xl font-bold text-[#172554] mt-1">
                          {interviewTrends.length}
                        </p>
                      </div>

                      <div className="bg-slate-50 rounded-xl p-4">
                        <p className="text-sm text-gray-500">
                          Latest Interview Score
                        </p>
                        <p className="text-2xl font-bold text-teal-700 mt-1">
                          {interviewTrends[
                            interviewTrends.length - 1
                          ].score}
                          /100
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="bg-slate-50 rounded-xl p-8 text-center">
                    <TrendingUp
                      className="mx-auto text-gray-400 mb-3"
                      size={32}
                    />
                    <h3 className="font-semibold text-gray-700">
                      No performance trend available
                    </h3>
                    <p className="text-sm text-gray-500 mt-2">
                      Complete an interview with an AI evaluation
                      to see your performance trend.
                    </p>
                  </div>
                )}
              </section>

              {/* Skill Performance */}
              <section className="bg-white border border-gray-200 rounded-2xl p-6 mb-8">
                <div className="flex items-center gap-2 mb-2">
                  <BrainCircuit
                    className="text-teal-700"
                    size={23}
                  />
                  <h2 className="text-lg font-bold text-[#172554]">
                    Skill Performance
                  </h2>
                </div>

                <p className="text-sm text-gray-500 mb-6">
                  Your question-weighted average scores from completed AI interviews.
                </p>

                {assessedSkills.length > 0 ? (
                  <div className="space-y-6">
                    {assessedSkills.map((skill) => (
                      <div key={skill.name}>
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-2">
                          <div>
                            <h3 className="font-semibold text-gray-800">
                              {skill.name}
                            </h3>
                            <p className="text-xs text-gray-500">
                              {skill.totalQuestions} question(s) evaluated
                            </p>
                          </div>

                          <div className="sm:text-right">
                            <p
                              className={`text-xl font-bold ${getScoreColor(
                                skill.score
                              )}`}
                            >
                              {skill.score}/100
                            </p>
                            <p className="text-xs text-gray-500">
                              {getRating(skill.score)}
                            </p>
                          </div>
                        </div>

                        <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                          <div
                            className={`h-2.5 rounded-full ${getProgressColor(
                              skill.score
                            )}`}
                            style={{
                              width: `${Math.max(
                                0,
                                Math.min(100, skill.score)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-slate-50 rounded-xl p-8 text-center">
                    <Target
                      className="mx-auto text-gray-400 mb-3"
                      size={32}
                    />
                    <h3 className="font-semibold text-gray-700">
                      No assessed skills yet
                    </h3>
                    <p className="text-sm text-gray-500 mt-2">
                      Complete an AI mock interview to receive
                      skill-wise scores.
                    </p>
                    <Link
                      to="/candidate/interview"
                      className="inline-flex mt-4 bg-teal-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold"
                    >
                      Start Mock Interview
                    </Link>
                  </div>
                )}
              </section>

              {/* Weak Skills / Focus Areas */}
              <section className="bg-white border border-gray-200 rounded-2xl p-6 mb-8">
                <div className="flex items-center gap-2 mb-2">
                  <Target
                    className="text-amber-600"
                    size={23}
                  />
                  <h2 className="text-lg font-bold text-[#172554]">
                    Priority Improvement Areas
                  </h2>
                </div>

                <p className="text-sm text-gray-500 mb-6">
                  Skills with an average score below 75 are highlighted
                  as areas that may benefit from more practice.
                </p>

                {weakestSkills.length > 0 ? (
                  <div className="space-y-4">
                    {weakestSkills.map((skill) => (
                      <div
                        key={skill.name}
                        className="border border-amber-100 bg-amber-50/50 rounded-xl p-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div>
                            <h3 className="font-semibold text-gray-800">
                              {skill.name}
                            </h3>
                            <p className="text-xs text-gray-500 mt-1">
                              Based on {skill.totalQuestions} evaluated
                              question(s)
                            </p>
                          </div>

                          <div className="sm:text-right">
                            <p className="text-lg font-bold text-amber-700">
                              {skill.score}/100
                            </p>
                            <p className="text-xs text-amber-700">
                              {getRating(skill.score)}
                            </p>
                          </div>
                        </div>

                        <div className="w-full bg-amber-100 rounded-full h-2 mt-3">
                          <div
                            className="bg-amber-500 h-2 rounded-full"
                            style={{
                              width: `${Math.max(
                                0,
                                Math.min(100, skill.score)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : assessedSkills.length > 0 ? (
                  <div className="bg-green-50 border border-green-100 rounded-xl p-5 flex gap-3">
                    <Award
                      className="text-green-600 shrink-0"
                      size={24}
                    />
                    <div>
                      <h3 className="font-semibold text-green-800">
                        Good progress!
                      </h3>
                      <p className="text-sm text-green-700 mt-1">
                        All currently assessed skills have scores of
                        75 or above. Continue practicing to maintain
                        your performance.
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    Skill improvement insights will appear after
                    your first evaluated interview.
                  </p>
                )}
              </section>

              {/* Resume Skills */}
              <section className="bg-white border border-gray-200 rounded-2xl p-6 mb-8">
                <h2 className="text-lg font-bold text-[#172554] mb-2">
                  Skills from Your Resume
                </h2>
                <p className="text-sm text-gray-500 mb-5">
                  These skills were extracted from your uploaded resume.
                  Green indicates that a skill has been evaluated.
                </p>

                {resumeSkills.length > 0 ? (
                  <div className="space-y-5">
                    {[
                      "Programming Languages",
                      "Frameworks & Libraries",
                      "Databases",
                      "Tools & Platforms",
                      "Core Concepts",
                      "Soft Skills",
                      "Other Skills",
                    ].map((category) => {
                      const categorySkills = resumeSkills.filter(
                        (skill) => skill.category === category
                      );

                      if (categorySkills.length === 0) return null;

                      return (
                        <div key={category}>
                          <h3 className="text-sm font-semibold text-gray-700 mb-3">
                            {category}
                          </h3>

                          <div className="flex flex-wrap gap-2">
                            {categorySkills.map((skill) => {
                              const isAssessed = Boolean(
                                scoreMap[
                                  skill.name.trim().toLowerCase()
                                ]?.totalQuestions
                              );

                              return (
                                <span
                                  key={`${category}-${skill.name}`}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                                    isAssessed
                                      ? "bg-green-50 text-green-800 border-green-200"
                                      : "bg-slate-50 text-slate-600 border-slate-200"
                                  }`}
                                  title={
                                    isAssessed
                                      ? "Assessed in an interview"
                                      : "Not yet assessed"
                                  }
                                >
                                  {skill.name}
                                  {isAssessed ? " ✓" : ""}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    No extracted resume skills found. Upload and
                    analyze your resume first.
                  </p>
                )}
              </section>

              {/* AI Recommendations */}
              <section className="bg-white border border-gray-200 rounded-2xl p-6 mb-8">
                <div className="flex items-center gap-2 mb-5">
                  <Lightbulb
                    className="text-teal-700"
                    size={22}
                  />
                  <h2 className="text-lg font-bold text-[#172554]">
                    AI Improvement Recommendations
                  </h2>
                </div>

                {recommendations.length > 0 ||
                areasToImprove.length > 0 ? (
                  <div className="space-y-5">
                    {areasToImprove.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-gray-800 mb-3">
                          Areas to Improve
                        </h3>
                        <ul className="space-y-2">
                          {areasToImprove.map((item, index) => (
                            <li
                              key={`${index}-${item}`}
                              className="flex gap-2 text-sm text-gray-600"
                            >
                              <Target
                                size={17}
                                className="text-amber-600 shrink-0 mt-0.5"
                              />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {recommendations.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-gray-800 mb-3">
                          Recommended Actions
                        </h3>
                        <ul className="space-y-2">
                          {recommendations.map((item, index) => (
                            <li
                              key={`${index}-${item}`}
                              className="flex gap-2 text-sm text-gray-600"
                            >
                              <CheckCircle2
                                size={17}
                                className="text-teal-600 shrink-0 mt-0.5"
                              />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    Complete an AI interview to receive personalized
                    improvement recommendations.
                  </p>
                )}
              </section>

              {/* Assessment Summary */}
              <section className="bg-[#172554] rounded-2xl p-6 text-white">
                <h2 className="text-lg font-bold">
                  Your Assessment Progress
                </h2>

                <p className="text-sm text-slate-300 mt-2">
                  You have completed {completedInterviews} interview(s)
                  with saved AI evaluations and {assessedQuestionCount}
                  {" "}skill-wise question evaluation(s).
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
                  <div className="bg-white/10 rounded-xl p-4">
                    <p className="text-sm text-slate-300">
                      Skills assessed
                    </p>
                    <p className="text-2xl font-bold mt-1">
                      {assessedSkills.length}
                    </p>
                  </div>

                  <div className="bg-white/10 rounded-xl p-4">
                    <p className="text-sm text-slate-300">
                      Skills pending
                    </p>
                    <p className="text-2xl font-bold mt-1">
                      {unassessedSkills.length}
                    </p>
                  </div>
                </div>

                <Link
                  to="/candidate/interview"
                  className="inline-flex items-center gap-2 mt-5 bg-white text-[#172554] px-5 py-2.5 rounded-lg font-semibold text-sm hover:bg-slate-100"
                >
                  Practice More Skills
                  <TrendingUp size={17} />
                </Link>
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default SkillAssessment;
