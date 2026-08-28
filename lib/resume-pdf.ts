/**
 * lib/resume-pdf.ts
 *
 * Renders a validated TailoredResume into a clean, single-column,
 * ATS-friendly PDF. Deliberately plain: no tables, no icons, no
 * multi-column layout, no photos — just consistent typography a
 * parser and a recruiter can both read.
 *
 * Internal-only fields (matchAnalysis, gaps, evidenceRef, validation)
 * are NEVER rendered here — this file only ever touches the resume
 * content fields.
 */

import { jsPDF } from "jspdf";
import type { TailoredResume } from "./resume-prompt";

const PAGE_WIDTH = 612; // US Letter, points (72dpi * 8.5in)
const PAGE_HEIGHT = 792;
const MARGIN_X = 54; // 0.75in
const MARGIN_TOP = 50;
const MARGIN_BOTTOM = 46;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const COLOR_TEXT: [number, number, number] = [20, 20, 20];
const COLOR_MUTED: [number, number, number] = [90, 90, 90];
const COLOR_RULE: [number, number, number] = [180, 180, 180];

export function generateResumePdf(resume: TailoredResume): Buffer {
  const doc = new jsPDF({
    unit: "pt",
    format: "letter",
    compress: true,
  });

  let y = MARGIN_TOP;

  const ensureSpace = (needed: number) => {
    if (y + needed > PAGE_HEIGHT - MARGIN_BOTTOM) {
      doc.addPage();
      y = MARGIN_TOP;
    }
  };

  const setBody = () => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...COLOR_TEXT);
  };

  const rule = () => {
    doc.setDrawColor(...COLOR_RULE);
    doc.setLineWidth(0.5);
    doc.line(MARGIN_X, y, PAGE_WIDTH - MARGIN_X, y);
    y += 12;
  };

  const sectionHeading = (title: string) => {
    ensureSpace(24);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...COLOR_TEXT);
    doc.text(title.toUpperCase(), MARGIN_X, y);
    y += 6;
    rule();
  };

  const paragraph = (text: string, opts?: { size?: number; gap?: number; italic?: boolean }) => {
    const size = opts?.size ?? 10;
    doc.setFont("helvetica", opts?.italic ? "italic" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...COLOR_TEXT);
    const lines: string[] = doc.splitTextToSize(text, CONTENT_WIDTH);
    for (const line of lines) {
      ensureSpace(size * 1.3);
      doc.text(line, MARGIN_X, y);
      y += size * 1.3;
    }
    y += opts?.gap ?? 4;
  };

  const bullet = (text: string) => {
    const indent = 12;
    const width = CONTENT_WIDTH - indent;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...COLOR_TEXT);
    const lines: string[] = doc.splitTextToSize(text, width);
    lines.forEach((line, i) => {
      ensureSpace(13);
      if (i === 0) {
        doc.text("\u2022", MARGIN_X, y);
      }
      doc.text(line, MARGIN_X + indent, y);
      y += 13;
    });
    y += 2;
  };

  // ---- Header: name + contact -------------------------------------------
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...COLOR_TEXT);
  doc.text(resume.contact.fullName, MARGIN_X, y);
  y += 22;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...COLOR_MUTED);
  const contactLine = [
    resume.contact.location,
    resume.contact.phone,
    resume.contact.email,
    resume.contact.linkedinUrl,
  ]
    .filter(Boolean)
    .join("   |   ");
  doc.text(contactLine, MARGIN_X, y);
  y += 14;

  if (resume.targetRole) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...COLOR_TEXT);
    doc.text(resume.targetRole, MARGIN_X, y);
    y += 18;
  } else {
    y += 6;
  }

  // ---- Summary -------------------------------------------------------
  if (resume.summary) {
    sectionHeading("Summary");
    setBody();
    paragraph(resume.summary, { gap: 8 });
  }

  // ---- Experience ------------------------------------------------------
  if (resume.experience?.length) {
    sectionHeading("Experience");
    for (const role of resume.experience) {
      ensureSpace(28);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...COLOR_TEXT);
      const titleLine = `${role.jobTitle} \u2014 ${role.company}`;
      doc.text(titleLine, MARGIN_X, y);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...COLOR_MUTED);
      const dateLine = `${role.startDate} \u2013 ${role.endDate}`;
      const dateWidth = doc.getTextWidth(dateLine);
      doc.text(dateLine, PAGE_WIDTH - MARGIN_X - dateWidth, y);
      y += 13;

      const locBits = [role.location, role.remote ? "Remote" : null].filter(Boolean).join(" \u00b7 ");
      if (locBits) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(9);
        doc.setTextColor(...COLOR_MUTED);
        doc.text(locBits, MARGIN_X, y);
        y += 12;
      }

      if (role.contextLine) {
        paragraph(role.contextLine, { size: 9, gap: 2, italic: true });
      }

      for (const b of role.bullets) {
        bullet(b.text);
      }
      y += 6;
    }
  }

  // ---- Projects ----------------------------------------------------
  if (resume.projects?.length) {
    sectionHeading("Projects");
    for (const p of resume.projects) {
      ensureSpace(20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...COLOR_TEXT);
      doc.text(p.name, MARGIN_X, y);
      y += 13;
      paragraph(p.description, { size: 9.5, gap: 2 });
      if (p.technologies?.length) {
        paragraph(p.technologies.join(", "), { size: 9, gap: 8, italic: true });
      } else {
        y += 4;
      }
    }
  }

  // ---- Skills --------------------------------------------------------
  if (resume.skills?.length) {
    sectionHeading("Skills");
    for (const group of resume.skills) {
      const line = group.category ? `${group.category}: ${group.items.join(", ")}` : group.items.join(", ");
      paragraph(line, { size: 9.5, gap: 4 });
    }
    y += 2;
  }

  // ---- Education ------------------------------------------------------
  if (resume.education?.length) {
    sectionHeading("Education");
    for (const ed of resume.education) {
      ensureSpace(24);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...COLOR_TEXT);
      const degreeLine = ed.minor ? `${ed.degree}, ${ed.major} (Minor: ${ed.minor})` : `${ed.degree}, ${ed.major}`;
      doc.text(degreeLine, MARGIN_X, y);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...COLOR_MUTED);
      const dateWidth = doc.getTextWidth(ed.graduationDate);
      doc.text(ed.graduationDate, PAGE_WIDTH - MARGIN_X - dateWidth, y);
      y += 13;

      const eduBits = [ed.institution, ed.gpa ? `GPA: ${ed.gpa}` : null].filter(Boolean).join(" \u00b7 ");
      doc.setFont("helvetica", "italic");
      doc.setFontSize(9.5);
      doc.setTextColor(...COLOR_MUTED);
      doc.text(eduBits, MARGIN_X, y);
      y += 13;

      if (ed.specializationNote) {
        paragraph(ed.specializationNote, { size: 9, gap: 6 });
      } else {
        y += 4;
      }
    }
  }

  // ---- Certifications --------------------------------------------------
  if (resume.certifications?.length) {
    sectionHeading("Certifications");
    for (const c of resume.certifications) {
      const line = c.date ? `${c.name} \u2014 ${c.issuer} (${c.date})` : `${c.name} \u2014 ${c.issuer}`;
      paragraph(line, { size: 9.5, gap: 3 });
    }
    y += 2;
  }

  // ---- Additional Info ---------------------------------------------
  if (resume.additionalInfo) {
    sectionHeading("Additional Information");
    paragraph(resume.additionalInfo, { size: 9.5, gap: 4 });
  }

  const output = doc.output("arraybuffer");
  return Buffer.from(output);
}
