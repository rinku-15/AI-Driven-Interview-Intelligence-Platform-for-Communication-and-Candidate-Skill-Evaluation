import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  User,
  Mail,
  Calendar,
  Award,
  MessageSquare,
  Brain,
  BriefcaseBusiness,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  Lightbulb,
  Loader2,
  Download,
} from "lucide-react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import {
  getCandidateInterviewReport,
  type RecruiterInterviewSessionResponse,
} from "../../api/interview";

const RecruiterInterviewReport = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [session, setSession] =
    useState<RecruiterInterviewSessionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const fetchReport = async () => {
      try {
        setLoading(true);
        setError("");

        if (!sessionId || !/^\d+$/.test(sessionId)) {
          throw new Error("Invalid interview session ID.");
        }

        const data = await getCandidateInterviewReport(Number(sessionId));
        if (isMounted) setSession(data);
      } catch (err) {
        console.error("Failed to load interview report:", err);
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load interview report."
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void fetchReport();

    return () => {
      isMounted = false;
    };
  }, [sessionId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-teal-600 mx-auto mb-3" />
          <p className="text-gray-600">Loading interview report...</p>
        </div>
      </div>
    );
  }

  if (error || !session || !session.evaluation) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-xl shadow-sm p-8 max-w-md w-full text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-800 mb-2">
            Report Unavailable
          </h2>
          <p className="text-gray-600 mb-6">
            {error || "The interview report could not be loaded."}
          </p>
          <button
            type="button"
            onClick={() => navigate("/recruiter/dashboard")}
            className="px-5 py-2.5 bg-teal-700 text-white rounded-lg hover:bg-teal-800"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const evaluation = session.evaluation;

  // Persisted evaluations may contain only some fields. Keep unavailable
  // values as null/empty instead of presenting missing scores as zero.
  const overallScore = evaluation.overall_score;
  const rating = evaluation.rating ?? "Not evaluated";
  const categoryScores = evaluation.category_scores;
  const communicationScore = categoryScores?.communication ?? null;
  const confidenceScore = categoryScores?.confidence ?? null;
  const technicalScore = categoryScores?.technical_relevance ?? null;
  const professionalismScore = categoryScores?.professionalism ?? null;
  const skillWiseScores = evaluation.skill_wise_scores ?? {};
  const overallStrengths = evaluation.overall_strengths ?? [];
  const areasToImprove = evaluation.areas_to_improve ?? [];
  const recommendations = evaluation.recommendations ?? [];
  const questionEvaluations = evaluation.question_evaluations ?? [];

  const formatScore = (score: number | null | undefined) =>
    typeof score === "number" && Number.isFinite(score)
      ? `${score}%`
      : "N/A";

  const formatDate = (date: string | null | undefined) => {
    if (!date) return "N/A";
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) return "N/A";

    return parsedDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;
    const contentWidth = pageWidth - margin * 2;
    const bottomMargin = 18;
    const lineHeight = 5;

    // jspdf-autotable adds lastAutoTable at runtime. This local type keeps
    // access typed without using `any`.
    const getLastTableY = () =>
      (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY ?? 52;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("SmartHire AI", margin, 18);
    doc.setFontSize(15);
    doc.text("Interview Performance Report", margin, 29);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Session ID: #${session.id}`, margin, 38);
    doc.text(`Generated: ${new Date().toLocaleDateString("en-IN")}`, margin, 44);

    autoTable(doc, {
      startY: 52,
      head: [["Candidate Information", "Details"]],
      body: [
        ["Candidate Name", session.candidate_name || "N/A"],
        ["Email", session.candidate_email || "N/A"],
        ["Interview Date", formatDate(session.started_at)],
        ["Interview Type", session.interview_type || "N/A"],
        ["Difficulty", session.difficulty || "N/A"],
        ["Status", session.status || "N/A"],
        ["Total Questions", String(session.questions?.length ?? 0)],
      ],
      theme: "grid",
      headStyles: { fillColor: [15, 118, 110] },
      margin: { left: margin, right: margin },
    });

    autoTable(doc, {
      startY: getLastTableY() + 8,
      head: [["Overall Performance", "Score"]],
      body: [
        ["Overall Score", formatScore(overallScore)],
        ["Rating", rating],
      ],
      theme: "grid",
      headStyles: { fillColor: [15, 118, 110] },
      margin: { left: margin, right: margin },
    });

    autoTable(doc, {
      startY: getLastTableY() + 8,
      head: [["Performance Category", "Score"]],
      body: [
        ["Communication", formatScore(communicationScore)],
        ["Confidence", formatScore(confidenceScore)],
        ["Technical Relevance", formatScore(technicalScore)],
        ["Professionalism", formatScore(professionalismScore)],
      ],
      theme: "grid",
      headStyles: { fillColor: [15, 118, 110] },
      margin: { left: margin, right: margin },
    });

    const skillRows = Object.entries(skillWiseScores).map(([skill, data]) => [
      skill,
      formatScore(data.score),
      String(data.total_questions ?? 0),
      data.rating || "N/A",
    ]);

    if (skillRows.length > 0) {
      autoTable(doc, {
        startY: getLastTableY() + 8,
        head: [["Skill", "Score", "Questions", "Rating"]],
        body: skillRows,
        theme: "grid",
        headStyles: { fillColor: [15, 118, 110] },
        margin: { left: margin, right: margin },
      });
    }

    let y = getLastTableY() + 12;

    const checkPageSpace = (requiredHeight: number) => {
      if (y + requiredHeight > pageHeight - bottomMargin) {
        doc.addPage();
        y = 20;
      }
    };

    // Keep stored answers untouched. This formatter only converts Markdown
    // into readable PDF text, code panels, and tables.
    const cleanPdfText = (text: string) =>
      text
        .replace(/\u2192/g, "->")
        .replace(/\u2013|\u2014/g, "-")
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/\u2022/g, "-")
        .replace(/\t/g, "    ");

    const addWrappedLine = (text: string, options?: { bold?: boolean; italic?: boolean; indent?: number }) => {
      const content = cleanPdfText(text);
      const fontSize = 9;
      doc.setFont("helvetica", options?.bold ? "bold" : options?.italic ? "italic" : "normal");
      doc.setFontSize(fontSize);
      const indent = options?.indent ?? 0;
      const lines = doc.splitTextToSize(content, contentWidth - indent);
      lines.forEach((line: string) => {
        checkPageSpace(lineHeight + 1);
        doc.text(line, margin + indent, y);
        y += lineHeight;
      });
    };

    const addParagraph = (label: string, value: string) => {
      checkPageSpace(12);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text(cleanPdfText(label), margin, y);
      y += 5;

      const source = value || "Not available.";
      const lines = source.replace(/\r/g, "").split("\n");
      let inCodeBlock = false;
      let codeLines: string[] = [];
      let tableLines: string[] = [];

      const flushCode = () => {
        if (!codeLines.length) return;
        const codeText = codeLines.map(cleanPdfText).join("\n");
        doc.setFont("courier", "normal");
        doc.setFontSize(7.5);
        const wrapped = codeText.split("\n").flatMap((line) =>
          doc.splitTextToSize(line || " ", contentWidth - 10) as string[]
        );
        const panelHeight = Math.max(10, wrapped.length * 4 + 6);
        if (y + panelHeight > pageHeight - bottomMargin) {
          doc.addPage();
          y = 20;
        }
        doc.setFillColor(245, 247, 250);
        doc.setDrawColor(220, 226, 232);
        doc.roundedRect(margin, y - 3, contentWidth, panelHeight, 2, 2, "FD");
        y += 2;
        wrapped.forEach((line) => {
          checkPageSpace(4);
          doc.setFont("courier", "normal");
          doc.setFontSize(7.5);
          doc.text(line, margin + 4, y);
          y += 4;
        });
        y += 4;
        codeLines = [];
      };

      const flushTable = () => {
        if (!tableLines.length) return;
        const rows = tableLines
          .filter((line) => !/^\s*\|?\s*:?-{3,}/.test(line))
          .map((line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cleanPdfText(cell.trim().replace(/\*\*/g, "").replace(/`/g, ""))));
        if (rows.length) {
          const head = [rows[0]];
          const body = rows.slice(1);
          autoTable(doc, {
            startY: y,
            head,
            body,
            theme: "grid",
            styles: { font: "helvetica", fontSize: 7, cellPadding: 2, overflow: "linebreak" },
            headStyles: { fillColor: [226, 240, 238], textColor: [20, 60, 56], fontStyle: "bold" },
            margin: { left: margin, right: margin, bottom: bottomMargin },
            tableWidth: contentWidth,
          });
          y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 4;
        }
        tableLines = [];
      };

      for (const rawLine of lines) {
        const line = rawLine.trimEnd();
        if (line.trim().startsWith("```")) {
          flushTable();
          if (inCodeBlock) flushCode();
          inCodeBlock = !inCodeBlock;
          continue;
        }
        if (inCodeBlock) {
          codeLines.push(rawLine);
          continue;
        }
        if (line.includes("|") && /^\s*\|?.+\|.+/.test(line)) {
          tableLines.push(line);
          continue;
        }
        flushTable();
        if (!line.trim()) {
          y += 2;
          continue;
        }
        const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+)$/);
        if (heading) {
          checkPageSpace(12);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(heading[1].length <= 2 ? 11 : 10);
          doc.text(cleanPdfText(heading[2].replace(/\*\*/g, "").replace(/\*/g, "")), margin, y);
          y += 6;
          continue;
        }
        const bullet = line.match(/^\s*(?:[-*+]\s+|\d+[.)]\s+)(.+)$/);
        const text = (bullet?.[1] ?? line).replace(/\*\*(.*?)\*\*/g, "$1").replace(/\*(.*?)\*/g, "$1").replace(/`([^`]+)`/g, "$1");
        addWrappedLine(`${bullet ? "- " : ""}${text}`, { indent: bullet ? 2 : 0 });
      }
      flushTable();
      if (inCodeBlock) flushCode();
      y += 3;
    };

    const addHeading = (heading: string, reserveHeight = 20) => {
      checkPageSpace(reserveHeight);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text(heading, margin, y);
      y += 9;
    };

    const addList = (heading: string, items: string[]) => {
      addHeading(heading, 30);
      if (items.length === 0) {
        addParagraph("Information", "No information available.");
        return;
      }
      items.forEach((item, index) => addParagraph(`${index + 1}.`, item));
      y += 3;
    };

    addList("Candidate Strengths", overallStrengths);
    addList("Areas to Improve", areasToImprove);
    addList("AI Recommendations", recommendations);

    addHeading("Question-wise Evaluation", 25);
    questionEvaluations.forEach((item) => {
      const question = session.questions?.find(
        (q) => q.question_number === item.question_number
      );
      const answer = session.answers?.find(
        (a) => a.question_number === item.question_number
      );

      checkPageSpace(50);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(`Question ${item.question_number}`, margin, y);
      y += 7;

      addParagraph("Question", question?.question || "Question unavailable.");
      addParagraph("Skill", item.skill || "General");
      addParagraph("Score", formatScore(item.score));
      addParagraph("Candidate Answer", answer?.answer || "No answer recorded.");
      addParagraph(
        "Strengths",
        item.strengths?.length
          ? item.strengths.map((point) => `- ${point}`).join("\n")
          : "None available."
      );
      addParagraph(
        "Missing Points",
        item.missing_points?.length
          ? item.missing_points.map((point) => `- ${point}`).join("\n")
          : "None."
      );
      addParagraph("AI Feedback", item.feedback || "Not available.");
      addParagraph(
        "Suggested Improved Answer",
        item.improved_answer || "Not available."
      );
      y += 5;
    });

    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(
        `SmartHire AI | Session #${session.id} | Page ${page} of ${pageCount}`,
        margin,
        pageHeight - 8
      );
    }

    doc.save(`SmartHire_Interview_Report_Session_${session.id}.pdf`);
  };

  const scoreCards = [
    {
      title: "Communication",
      score: communicationScore,
      icon: MessageSquare,
    },
    {
      title: "Confidence",
      score: confidenceScore,
      icon: ShieldCheck,
    },
    {
      title: "Technical Relevance",
      score: technicalScore,
      icon: Brain,
    },
    {
      title: "Professionalism",
      score: professionalismScore,
      icon: BriefcaseBusiness,
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <button
            type="button"
            onClick={() => navigate("/recruiter/dashboard")}
            className="flex items-center gap-2 text-gray-600 hover:text-teal-700 mb-4"
          >
            <ArrowLeft size={18} />
            Back to Recruiter Dashboard
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Interview Performance Report
              </h1>
              <p className="text-gray-500 mt-1">
                Detailed AI-powered candidate evaluation
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadPDF}
                className="flex items-center gap-2 px-4 py-2 bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors"
              >
                <Download size={18} />
                Download PDF
              </button>
              <span className="px-4 py-2 bg-green-100 text-green-700 rounded-full text-sm font-semibold">
                Completed Interview
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Candidate Information */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-800 mb-5">
            Candidate Information
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-teal-50 rounded-lg">
                <User className="text-teal-700" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Candidate</p>
                <p className="font-semibold text-gray-800">
                  {session.candidate_name}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-50 rounded-lg">
                <Mail className="text-blue-700" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Email</p>
                <p className="font-semibold text-gray-800 break-all">
                  {session.candidate_email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-50 rounded-lg">
                <Calendar className="text-purple-700" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Interview Date</p>
                <p className="font-semibold text-gray-800">
                  {formatDate(session.started_at)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="p-3 bg-orange-50 rounded-lg">
                <Award className="text-orange-700" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Interview Type</p>
                <p className="font-semibold text-gray-800 capitalize">
                  {session.interview_type}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 mt-6 pt-5 border-t border-gray-100">
            <span className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-sm">
              Difficulty: <strong className="capitalize">{session.difficulty}</strong>
            </span>
            <span className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-sm">
              Session ID: <strong>#{session.id}</strong>
            </span>
            <span className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-sm">
              Questions: <strong>{session.questions?.length ?? 0}</strong>
            </span>
          </div>
        </section>

        {/* Overall Score */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <h2 className="text-lg font-bold text-gray-800">
                Overall Interview Performance
              </h2>
              <p className="text-gray-500 text-sm mt-1">
                Overall score based on AI evaluation
              </p>
              <p className="text-3xl font-bold text-teal-700 mt-4">
                {formatScore(overallScore)}
              </p>
              <span className="inline-block mt-2 px-3 py-1 bg-teal-50 text-teal-700 rounded-full text-sm font-semibold">
                {rating}
              </span>
            </div>

            <div className="w-full md:max-w-md">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-600">Overall Score</span>
                <strong className="text-gray-800">
                  {formatScore(overallScore)}
                </strong>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-4">
                <div
                  className="bg-teal-600 h-4 rounded-full transition-all"
                  style={{
                    width:
                      typeof overallScore === "number" &&
                      Number.isFinite(overallScore)
                        ? `${Math.min(100, Math.max(0, overallScore))}%`
                        : "0%",
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Category Scores */}
        <section>
          <h2 className="text-lg font-bold text-gray-800 mb-4">
            Performance Breakdown
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {scoreCards.map((item) => {
              const Icon = item.icon;
              const hasScore =
                typeof item.score === "number" && Number.isFinite(item.score);

              return (
                <div
                  key={item.title}
                  className="bg-white rounded-xl shadow-sm border border-gray-100 p-5"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-gray-100 rounded-lg">
                      <Icon className="text-gray-700" size={22} />
                    </div>
                    <span className="text-2xl font-bold text-gray-800">
                      {formatScore(item.score)}
                    </span>
                  </div>
                  <h3 className="font-semibold text-gray-800">{item.title}</h3>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-3">
                    <div
                      className="bg-teal-600 h-2 rounded-full"
                      style={{
                        width: hasScore
                          ? `${Math.min(100, Math.max(0, item.score as number))}%`
                          : "0%",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Skill-wise Scores */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-800 mb-5">
            Skill-wise Performance
          </h2>
          {Object.keys(skillWiseScores).length === 0 ? (
            <p className="text-gray-500">
              No skill-wise evaluation data available.
            </p>
          ) : (
            <div className="space-y-5">
              {Object.entries(skillWiseScores).map(([skill, data]) => (
                <div key={skill}>
                  <div className="flex justify-between gap-3 mb-2">
                    <div>
                      <p className="font-semibold text-gray-800">{skill}</p>
                      <p className="text-xs text-gray-500">
                        {data.total_questions} question(s) · {data.rating}
                      </p>
                    </div>
                    <span className="font-bold text-teal-700">
                      {formatScore(data.score)}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-teal-600 h-2 rounded-full"
                      style={{
                        width:
                          typeof data.score === "number" &&
                          Number.isFinite(data.score)
                            ? `${Math.min(100, Math.max(0, data.score))}%`
                            : "0%",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Strengths and Improvement Areas */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-2 mb-5">
              <CheckCircle className="text-green-600" />
              <h2 className="text-lg font-bold text-gray-800">
                Candidate Strengths
              </h2>
            </div>
            {overallStrengths.length > 0 ? (
              <ul className="space-y-3">
                {overallStrengths.map((item, index) => (
                  <li key={index} className="flex gap-3 text-gray-700">
                    <CheckCircle
                      size={18}
                      className="text-green-600 shrink-0 mt-0.5"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-500">
                No strengths information available.
              </p>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-2 mb-5">
              <AlertCircle className="text-orange-600" />
              <h2 className="text-lg font-bold text-gray-800">
                Areas to Improve
              </h2>
            </div>
            {areasToImprove.length > 0 ? (
              <ul className="space-y-3">
                {areasToImprove.map((item, index) => (
                  <li key={index} className="flex gap-3 text-gray-700">
                    <AlertCircle
                      size={18}
                      className="text-orange-600 shrink-0 mt-0.5"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-500">
                No improvement areas available.
              </p>
            )}
          </div>
        </section>

        {/* Recommendations */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center gap-2 mb-5">
            <Lightbulb className="text-yellow-600" />
            <h2 className="text-lg font-bold text-gray-800">
              AI Recommendations
            </h2>
          </div>
          {recommendations.length > 0 ? (
            <ul className="space-y-3">
              {recommendations.map((item, index) => (
                <li key={index} className="flex gap-3 text-gray-700">
                  <span className="w-7 h-7 flex items-center justify-center rounded-full bg-yellow-50 text-yellow-700 text-sm font-semibold shrink-0">
                    {index + 1}
                  </span>
                  <span className="pt-1">{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-500">No recommendations available.</p>
          )}
        </section>

        {/* Question-wise Evaluation */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-800 mb-5">
            Question-wise Evaluation
          </h2>
          {questionEvaluations.length > 0 ? (
            <div className="space-y-5">
              {questionEvaluations.map((item) => {
                const question = session.questions?.find(
                  (q) => q.question_number === item.question_number
                );
                const answer = session.answers?.find(
                  (a) => a.question_number === item.question_number
                );

                return (
                  <div
                    key={item.question_number}
                    className="border border-gray-200 rounded-xl p-5"
                  >
                    <div className="flex flex-wrap justify-between gap-3 mb-4">
                      <div>
                        <span className="text-sm font-semibold text-teal-700">
                          Question {item.question_number}
                        </span>
                        <h3 className="font-semibold text-gray-800 mt-1">
                          {question?.question ||
                            `Question ${item.question_number}`}
                        </h3>
                        <p className="text-sm text-gray-500 mt-1">
                          Skill: {item.skill || "General"}
                        </p>
                      </div>
                      <span className="h-fit px-3 py-1 bg-teal-50 text-teal-700 rounded-full font-bold text-sm">
                        {formatScore(item.score)}
                      </span>
                    </div>

                    <div className="mb-4">
                      <p className="text-sm font-semibold text-gray-700 mb-1">
                        Candidate Answer
                      </p>
                      <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3 whitespace-pre-wrap">
                        {answer?.answer || "No answer recorded."}
                      </p>
                    </div>

                    {item.strengths && item.strengths.length > 0 && (
                      <div className="mb-4">
                        <p className="text-sm font-semibold text-green-700 mb-2">
                          Strengths
                        </p>
                        <ul className="list-disc pl-5 text-sm text-gray-600 space-y-1">
                          {item.strengths.map((point, index) => (
                            <li key={index}>{point}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {item.missing_points && item.missing_points.length > 0 && (
                      <div className="mb-4">
                        <p className="text-sm font-semibold text-orange-700 mb-2">
                          Missing Points
                        </p>
                        <ul className="list-disc pl-5 text-sm text-gray-600 space-y-1">
                          {item.missing_points.map((point, index) => (
                            <li key={index}>{point}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {item.feedback && (
                      <div className="mb-4">
                        <p className="text-sm font-semibold text-gray-700 mb-1">
                          AI Feedback
                        </p>
                        <p className="text-sm text-gray-600">{item.feedback}</p>
                      </div>
                    )}

                    {item.improved_answer && (
                      <div>
                        <p className="text-sm font-semibold text-blue-700 mb-1">
                          Suggested Improved Answer
                        </p>
                        <p className="text-sm text-gray-600 bg-blue-50 rounded-lg p-3 whitespace-pre-wrap">
                          {item.improved_answer}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500">
              No question-wise evaluation available.
            </p>
          )}
        </section>

        {/* Footer */}
        <div className="text-center text-sm text-gray-500 pb-4">
          SmartHire AI · Interview Performance Report · Session #{session.id}
        </div>
      </main>
    </div>
  );
};

export default RecruiterInterviewReport;
