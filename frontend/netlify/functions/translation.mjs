export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return response(405, { error: "Method not allowed." });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return response(400, { error: "Invalid JSON body." });
  }

  const company = clean(payload.company_name);
  const industry = clean(payload.industry);
  const challenge = clean(payload.challenge);
  const outcome = clean(payload.desired_outcome);
  const constraints = clean(payload.constraints);
  const horizon = clean(payload.time_horizon) || "To be defined";

  if (!company || company.length > 160 || !industry || industry.length > 120 ||
      challenge.length < 20 || challenge.length > 5000 ||
      outcome.length < 10 || outcome.length > 2000 || constraints.length > 2000) {
    return response(400, {
      error: "Please check the company, industry, challenge and desired outcome fields."
    });
  }

  const requirements = [
    { id: "BR-001", title: "Business outcome definition", category: "business", priority: "high",
      description: `Agree on an observable outcome linked to: ${outcome}` },
    { id: "DR-001", title: "Data availability assessment", category: "data", priority: "high",
      description: "Inventory relevant datasets, field definitions, time coverage and data quality." },
    { id: "AR-001", title: "Baseline and segmentation", category: "technical", priority: "high",
      description: "Produce a reproducible baseline and assess relevant business segments." },
    { id: "GR-001", title: "Consultant approval", category: "governance", priority: "high",
      description: "Require consultant review before execution or external action." }
  ];

  return response(200, {
    business_summary: `${company} operates in ${industry}. Stated challenge: ${challenge}`,
    problem_statement: `Determine the drivers and business implications of the challenge, then evaluate evidence-backed options aligned with: ${outcome}`,
    objectives: [
      "Clarify and measure the business challenge.",
      "Define measurable progress toward the desired outcome.",
      "Establish a baseline and success criteria before implementation."
    ],
    analytical_questions: [
      "Which KPI best represents the problem, and how is it calculated?",
      "How has the KPI changed over time?",
      "Can results be segmented by product, location, customer, channel or process?",
      "What decision will management make differently after the analysis?"
    ],
    data_requirements: [
      "Dated business events or transaction records.",
      "Stable identifiers for relevant entities.",
      "KPI definitions and calculation rules.",
      "Dimensions needed to compare segments and time periods."
    ],
    proposed_approach: [
      "Discovery: validate context, stakeholders and decisions.",
      "Data readiness: inspect sources, definitions, completeness and quality.",
      "Baseline: quantify the current situation.",
      "Investigation: test plausible explanations using reproducible methods.",
      "Recommendation: present evidence, limitations and next steps."
    ],
    assumptions_and_gaps: [
      "Stakeholder understanding has not yet been validated.",
      "No dataset has been inspected; data readiness is unknown.",
      `Constraints: ${constraints || "Not specified."}`,
      `Time horizon: ${horizon}.`
    ],
    requirements,
    approval_required: true,
    disclaimer: "Preliminary deterministic draft. A consultant must validate it with the client before approval."
  });
};

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function response(statusCode, data) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  };
}
