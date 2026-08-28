"use client";

import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import type { TailoredResume } from "@/lib/resume-prompt";
import type { ResumeScores } from "@/lib/scoring";

const ACCEPTED_EXTENSIONS = ".pdf,.docx,.doc,.txt";
const MAX_FILE_BYTES = 8 * 1024 * 1024;

const LOADING_STAGES = [
  "Analyzing resume...",
  "Tailoring resume...",
  "Generating PDF...",
];

interface ResumeApiResult {
  candidateProfile: unknown;
  resume: TailoredResume;
  scores: ResumeScores;
  pdf: { base64: string; filename: string };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function base64ToBlob(base64: string, mime: string): Blob {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  return new Blob([new Uint8Array(byteNumbers)], { type: mime });
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function Home() {
  const [input, setInput] = useState("");

  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
    }),
  });

  // ---- Resume optimizer state ---------------------------------------
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [resumeLoading, setResumeLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [resumeResult, setResumeResult] = useState<ResumeApiResult | null>(null);

  useEffect(() => {
    if (!resumeLoading) {
      setLoadingStage(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingStage((s) => Math.min(s + 1, LOADING_STAGES.length - 1));
    }, 3500);
    return () => clearInterval(interval);
  }, [resumeLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!input.trim()) return;

    sendMessage({
      text: input,
    });

    setInput("");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    const okExtension = /\.(pdf|docx?|txt)$/i.test(file.name);
    if (!okExtension) {
      setResumeError("Unsupported file type. Please upload a PDF, DOCX, or TXT resume.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setResumeError("That file is too large. Please upload a resume under 8MB.");
      return;
    }

    setResumeError(null);
    setResumeResult(null);
    setResumeFile(file);
  };

  const removeFile = () => {
    setResumeFile(null);
    setResumeError(null);
    setResumeResult(null);
  };

  const handleOptimize = async () => {
    if (!resumeFile) return;
    setResumeLoading(true);
    setResumeError(null);
    setResumeResult(null);

    try {
      const form = new FormData();
      form.append("resume", resumeFile);
      if (jobDescription.trim()) {
        form.append("jobDescription", jobDescription.trim());
      }

      const res = await fetch("/api/resume", {
        method: "POST",
        body: form,
      });

      const data = await res.json();

      if (!res.ok) {
        setResumeError(data?.error ?? "Something went wrong optimizing your resume.");
        return;
      }

      setResumeResult(data as ResumeApiResult);
    } catch {
      setResumeError("Network error while optimizing your resume. Please try again.");
    } finally {
      setResumeLoading(false);
    }
  };

  const downloadOptimizedPdf = () => {
    if (!resumeResult) return;
    const blob = base64ToBlob(resumeResult.pdf.base64, "application/pdf");
    downloadBlob(blob, resumeResult.pdf.filename);
  };

  const downloadOriginal = () => {
    if (!resumeFile) return;
    downloadBlob(resumeFile, resumeFile.name);
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b14] text-white">
      {/* Background glow */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-purple-600/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/10 blur-3xl" />

        {/* Grid */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "50px 50px",
          }}
        />
      </div>

      {/* Main container */}
      <div className="relative mx-auto flex min-h-screen max-w-4xl flex-col px-4 py-6">
        {/* Header */}
        <header className="mb-6 flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-4 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 text-xl shadow-lg shadow-purple-500/20">
              ✦
            </div>

            <div>
              <h1 className="font-semibold">AI Assistant</h1>
              <p className="text-xs text-gray-400">Powered by Gemini</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-gray-300">
            <span className="h-2 w-2 rounded-full bg-green-400 shadow-lg shadow-green-400/50" />
            Online
          </div>
        </header>

        {/* Chat area */}
        <div className="flex-1 overflow-y-auto rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur-xl md:p-8">
          {messages.length === 0 ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-purple-500/20 to-blue-500/20 text-4xl shadow-xl">
                ✨
              </div>

              <h2 className="text-3xl font-bold">How can I help you?</h2>

              <p className="mt-3 max-w-md text-gray-400">
                Ask me anything, or attach your resume below to tailor it for a job.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <button
                  onClick={() => setInput("Explain React in simple words")}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-gray-300 transition hover:bg-white/10"
                >
                  💡 Explain React
                </button>

                <button
                  onClick={() => setInput("Give me a JavaScript coding challenge")}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-gray-300 transition hover:bg-white/10"
                >
                  💻 Coding challenge
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-5 py-3 ${
                      message.role === "user"
                        ? "rounded-br-md bg-gradient-to-r from-purple-600 to-blue-600 shadow-lg shadow-purple-500/10"
                        : "rounded-bl-md border border-white/10 bg-white/[0.07]"
                    }`}
                  >
                    <div className="mb-1 text-xs font-medium text-gray-300">
                      {message.role === "user" ? "You" : "AI Assistant"}
                    </div>

                    <div className="whitespace-pre-wrap text-sm leading-7 text-gray-100">
                      {message.parts.map((part, index) => {
                        if (part.type === "text") {
                          return <span key={index}>{part.text}</span>;
                        }
                        return null;
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Resume Optimizer panel — only shown once a file is attached */}
        {resumeFile && (
          <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.06] p-5 shadow-xl backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 text-sm">
                <span className="text-xl">📄</span>
                <div>
                  <div className="font-medium text-gray-100">{resumeFile.name}</div>
                  <div className="text-xs text-gray-400">{formatFileSize(resumeFile.size)}</div>
                </div>
              </div>
              <button
                onClick={removeFile}
                disabled={resumeLoading}
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-gray-300 transition hover:bg-white/10 disabled:opacity-40"
              >
                Remove
              </button>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-medium text-gray-400">
                Paste Job Description (optional)
              </label>
              <textarea
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                disabled={resumeLoading}
                rows={4}
                placeholder="Paste the target job description here to tailor the resume against it..."
                className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] p-3 text-sm text-gray-100 outline-none placeholder:text-gray-500 focus:border-purple-500/50 disabled:opacity-50"
              />
            </div>

            {resumeError && (
              <div className="mt-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {resumeError}
              </div>
            )}

            {!resumeResult && (
              <button
                onClick={handleOptimize}
                disabled={resumeLoading}
                className="mt-4 w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-5 py-3 text-sm font-medium transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
              >
                {resumeLoading ? LOADING_STAGES[loadingStage] : "Optimize Resume ✨"}
              </button>
            )}

            {resumeResult && (
              <div className="mt-4 space-y-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-green-400">
                  <span>✅</span>
                  Resume optimized successfully
                </div>

                <div className="grid gap-2 text-sm text-gray-300 sm:grid-cols-2">
                  <div>
                    <span className="text-gray-500">Target role: </span>
                    {resumeResult.resume.targetRole || "—"}
                  </div>
                  {resumeResult.scores.overallJdMatch !== null && (
                    <div>
                      <span className="text-gray-500">JD match: </span>
                      {resumeResult.scores.overallJdMatch}%
                    </div>
                  )}
                  {resumeResult.scores.mustHaveCoverage !== null && (
                    <div>
                      <span className="text-gray-500">Must-have coverage: </span>
                      {resumeResult.scores.mustHaveCoverage}%
                    </div>
                  )}
                  <div>
                    <span className="text-gray-500">ATS readiness: </span>
                    {resumeResult.scores.atsReadiness}%
                  </div>
                </div>

                {resumeResult.resume.gaps?.length > 0 && (
                  <div className="text-sm">
                    <div className="mb-1 text-gray-500">Key gaps</div>
                    <ul className="list-inside list-disc space-y-1 text-gray-300">
                      {resumeResult.resume.gaps.slice(0, 5).map((g, i) => (
                        <li key={i}>{g.requirement}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {resumeResult.resume.keywordsUsed?.length > 0 && (
                  <div className="text-sm">
                    <div className="mb-1.5 text-gray-500">Keywords used</div>
                    <div className="flex flex-wrap gap-1.5">
                      {resumeResult.resume.keywordsUsed.slice(0, 12).map((k, i) => (
                        <span
                          key={i}
                          className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-gray-300"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                  <button
                    onClick={downloadOptimizedPdf}
                    className="flex-1 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-4 py-2.5 text-sm font-medium transition hover:scale-[1.01]"
                  >
                    Download Optimized PDF
                  </button>
                  <button
                    onClick={downloadOriginal}
                    className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-gray-200 transition hover:bg-white/10"
                  >
                    Download Original Resume
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="mt-5 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] p-2 shadow-xl backdrop-blur-xl"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_EXTENSIONS}
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach resume (PDF, DOCX, or TXT)"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-gray-300 transition hover:bg-white/10"
          >
            📎
          </button>

          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me anything..."
            className="flex-1 bg-transparent px-2 py-3 text-sm text-white outline-none placeholder:text-gray-500"
          />

          <button
            type="submit"
            disabled={status !== "ready" || !input.trim()}
            className="rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-5 py-3 text-sm font-medium transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
          >
            Send ↑
          </button>
        </form>

        <p className="mt-3 text-center text-xs text-gray-600">made by Malik Awais.</p>
      </div>
    </main>
  );
}
