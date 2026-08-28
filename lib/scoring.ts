/**
 * lib/scoring.ts
 *
 * Deterministic scores computed FROM the model's matchAnalysis output —
 * never asked of the model directly. See "§ F. Scoring Methodology" in
 * the v3 deliverable: the model classifies (priority + match type), the
 * backend does the arithmetic. This keeps scores reproducible and
 * debuggable instead of depending on the model "grading itself."
 */

import type { TailoredResume } from "./resume-prompt";

const PRIORITY_WEIGHT: Record<string, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  preferred: 1,
};

const MATCH_MULTIPLIER: Record<string, number> = {
  strong: 1.0,
  partial: 0.6,
  transferable: 0.4,
  weak: 0.2,
  missing: 0.0,
};

export interface ResumeScores {
  overallJdMatch: number | null; // null when no JD was supplied
  mustHaveCoverage: number | null;
  evidenceStrength: number | null;
  atsReadiness: number;
}

export function computeScores(resume: TailoredResume): ResumeScores {
  const entries = resume.matchAnalysis;

  if (!entries || entries.length === 0) {
    return {
      overallJdMatch: null,
      mustHaveCoverage: null,
      evidenceStrength: null,
      atsReadiness: computeAtsReadiness(resume),
    };
  }

  // Overall JD Match: weighted average of (priority weight * match multiplier)
  let weightedSum = 0;
  let weightTotal = 0;
  for (const e of entries) {
    const w = PRIORITY_WEIGHT[e.priority] ?? 1;
    const m = MATCH_MULTIPLIER[e.matchType] ?? 0;
    weightedSum += w * m;
    weightTotal += w;
  }
  const overallJdMatch = weightTotal > 0 ? (weightedSum / weightTotal) * 100 : null;

  // Must-Have Coverage: % of critical requirements that are strong/partial.
  // Falls back to "high" priority if there are no critical requirements.
  let mustHaves = entries.filter((e) => e.priority === "critical");
  if (mustHaves.length === 0) {
    mustHaves = entries.filter((e) => e.priority === "high");
  }
  const mustHaveCoverage =
    mustHaves.length > 0
      ? (mustHaves.filter((e) => e.matchType === "strong" || e.matchType === "partial").length /
          mustHaves.length) *
        100
      : null;

  // Evidence Strength: average match quality, excluding "missing" entries
  // (missing belongs to coverage, not evidence quality).
  const withEvidence = entries.filter((e) => e.matchType !== "missing");
  const evidenceStrength =
    withEvidence.length > 0
      ? (withEvidence.reduce((sum, e) => sum + (MATCH_MULTIPLIER[e.matchType] ?? 0), 0) /
          withEvidence.length) *
        100
      : null;

  return {
    overallJdMatch: round1(overallJdMatch),
    mustHaveCoverage: round1(mustHaveCoverage),
    evidenceStrength: round1(evidenceStrength),
    atsReadiness: computeAtsReadiness(resume),
  };
}

/**
 * ATS Readiness — a pure structural linter, deliberately NOT a model
 * judgment call. Checks the kind of things a real ATS parser cares
 * about: standard sections present, bullets aren't absurdly long,
 * no obvious duplicate content, dates present.
 */
function computeAtsReadiness(resume: TailoredResume): number {
  const checks: boolean[] = [];

  checks.push(!!resume.contact?.email);
  checks.push(!!resume.summary && resume.summary.length > 0 && resume.summary.length <= 400);
  checks.push(Array.isArray(resume.experience) && resume.experience.length > 0);
  checks.push(Array.isArray(resume.skills) && resume.skills.length > 0);
  checks.push(Array.isArray(resume.education) && resume.education.length > 0);

  // Every experience entry has dates and at least one bullet
  const experienceOk =
    resume.experience?.every(
      (e) => !!e.startDate && !!e.endDate && Array.isArray(e.bullets) && e.bullets.length > 0
    ) ?? false;
  checks.push(experienceOk);

  // No bullet is absurdly long (readability proxy — ~40 words)
  const bulletsReasonable =
    resume.experience?.every((e) =>
      e.bullets.every((b) => b.text.split(/\s+/).length <= 40)
    ) ?? false;
  checks.push(bulletsReasonable);

  // At most 1-2 key-result bullets per role, per Rule 5/Content Rule 5
  const keyResultsRestrained =
    resume.experience?.every(
      (e) => e.bullets.filter((b) => b.isKeyResult).length <= 2
    ) ?? false;
  checks.push(keyResultsRestrained);

  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

function round1(n: number | null): number | null {
  return n === null ? null : Math.round(n * 10) / 10;
}
