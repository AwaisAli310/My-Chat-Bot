import { generateObject } from "ai";
import { google } from "@ai-sdk/google";
import {
  buildResumeTailorPrompt,
  tailoredResumeSchema,
  type CandidateProfile,
  type TailoredResume,
} from "@/lib/resume-prompt";
import { extractResumeText, parseResumeToProfile } from "@/lib/resume-parser";
import { computeScores } from "@/lib/scoring";
import { generateResumePdf } from "@/lib/resume-pdf";

const ACCEPTED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "text/plain",
]);
const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8MB

export const runtime = "nodejs"; // pdf-parse/mammoth need Node, not edge
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("resume");
    const jobDescription = (form.get("jobDescription") as string | null) ?? undefined;

    if (!(file instanceof File) || file.size === 0) {
      return Response.json(
        { error: "Please attach a resume file (PDF, DOCX, or TXT)." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return Response.json(
        { error: "Resume file is too large. Please upload a file under 8MB." },
        { status: 413 }
      );
    }

   
    if (file.type && !ACCEPTED_MIME_TYPES.has(file.type)) {
      return Response.json(
        { error: "Unsupported file type. Please upload a PDF, DOCX, or TXT resume." },
        { status: 415 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());

  
    let rawText: string;
    try {
      rawText = await extractResumeText(bytes, file.type);
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : "Failed to read resume file." },
        { status: 400 }
      );
    }

    if (!rawText.trim()) {
      return Response.json(
        { error: "Could not extract any text from the uploaded resume." },
        { status: 422 }
      );
    }

    
    const candidateProfile: CandidateProfile = await parseResumeToProfile(rawText);

    
    const tailored = await generateTailoredResume(candidateProfile, jobDescription);

    
    const factLockErrors = validateFactLock(candidateProfile, tailored);
    let finalResume = tailored;
    if (factLockErrors.length > 0) {
      const retried = await generateTailoredResume(candidateProfile, jobDescription);
      const retryErrors = validateFactLock(candidateProfile, retried);
      if (retryErrors.length > 0) {
        return Response.json(
          {
            error:
              "Resume generation failed integrity validation twice and was not returned.",
            details: retryErrors,
          },
          { status: 502 }
        );
      }
      finalResume = retried;
    }

    
    const scores = computeScores(finalResume);

    
    let pdfBase64: string;
    try {
      const pdfBuffer = generateResumePdf(finalResume);
      pdfBase64 = pdfBuffer.toString("base64");
    } catch (err) {
      console.error("[/api/resume] PDF generation failed:", err);
      return Response.json(
        { error: "The resume was tailored successfully, but PDF generation failed." },
        { status: 500 }
      );
    }

    return Response.json({
      candidateProfile,
      resume: finalResume,
      scores,
      pdf: {
        base64: pdfBase64,
        filename: buildPdfFilename(finalResume.contact.fullName),
      },
    });
  } catch (err) {
    console.error("[/api/resume] generation failed:", err);
    return Response.json(
      { error: "Something went wrong generating the resume. Please try again." },
      { status: 500 }
    );
  }
}

function buildPdfFilename(fullName: string): string {
  const slug = fullName
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .toLowerCase();
  return `${slug || "resume"}-optimized.pdf`;
}

async function generateTailoredResume(
  candidateProfile: CandidateProfile,
  targetJobDescription: string | undefined
): Promise<TailoredResume> {
  const { object } = await generateObject({
    model: google("gemini-3.6-flash"),
    schema: tailoredResumeSchema,
    prompt: buildResumeTailorPrompt({ candidateProfile, targetJobDescription }),
  });
  return object;
}


function validateFactLock(
  input: CandidateProfile,
  output: TailoredResume
): string[] {
  const errors: string[] = [];

  const inputRoles = new Set(
    input.experience.map((e) => `${e.company}|${e.jobTitle}|${e.startDate}|${e.endDate}`)
  );
  for (const e of output.experience) {
    const key = `${e.company}|${e.jobTitle}|${e.startDate}|${e.endDate}`;
    if (!inputRoles.has(key)) {
      errors.push(`Experience entry not found in source profile: ${key}`);
    }
  }

  const inputEdu = new Set(
    input.education.map((ed) => `${ed.institution}|${ed.degree}|${ed.major}`)
  );
  for (const ed of output.education) {
    const key = `${ed.institution}|${ed.degree}|${ed.major}`;
    if (!inputEdu.has(key)) {
      errors.push(`Education entry not found in source profile: ${key}`);
    }
  }

  if (output.contact.email !== input.email) {
    errors.push(`Email mismatch: expected "${input.email}", got "${output.contact.email}"`);
  }

  return errors;
}
