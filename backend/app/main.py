import csv, io, os
from typing import Literal
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="AURA API", version="0.1.0",
              description="Business Intelligence Consultant and Business-to-Technology Translation.")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"],
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

class DiscoveryInput(BaseModel):
    company_name: str = Field(min_length=1, max_length=160)
    industry: str = Field(min_length=1, max_length=120)
    challenge: str = Field(min_length=20, max_length=5000)
    desired_outcome: str = Field(min_length=10, max_length=2000)
    constraints: str = Field(default="", max_length=2000)
    time_horizon: Literal["30 days", "90 days", "6 months", "12 months", "To be defined"] = "To be defined"

@app.get("/health")
def health():
    return {"status": "ok", "service": "aura-api", "version": "0.1.0"}

@app.post("/api/v1/translation")
def translate(payload: DiscoveryInput):
    # Transparent deterministic baseline; not presented as an LLM or autonomous agent.
    requirements = [
        {"id":"BR-001","title":"Business outcome definition","category":"business","priority":"high",
         "description":f"Agree on an observable outcome linked to: {payload.desired_outcome}"},
        {"id":"DR-001","title":"Data availability assessment","category":"data","priority":"high",
         "description":"Inventory relevant datasets, field definitions, time coverage and data quality."},
        {"id":"AR-001","title":"Baseline and segmentation","category":"technical","priority":"high",
         "description":"Produce a reproducible baseline and assess relevant business segments."},
        {"id":"GR-001","title":"Consultant approval","category":"governance","priority":"high",
         "description":"Require consultant review before execution or external action."}
    ]
    return {
      "business_summary":f"{payload.company_name} operates in {payload.industry}. Stated challenge: {payload.challenge}",
      "problem_statement":f"Determine the drivers and business implications of the challenge, then evaluate evidence-backed options aligned with: {payload.desired_outcome}",
      "objectives":["Clarify and measure the business challenge.","Define measurable progress toward the desired outcome.","Establish a baseline and success criteria before implementation."],
      "analytical_questions":["Which KPI best represents the problem, and how is it calculated?","How has the KPI changed over time?","Can results be segmented by product, location, customer, channel or process?","What decision will management make differently after the analysis?"],
      "data_requirements":["Dated business events or transaction records.","Stable identifiers for relevant entities.","KPI definitions and calculation rules.","Dimensions needed to compare segments and time periods."],
      "proposed_approach":["Discovery: validate context, stakeholders and decisions.","Data readiness: inspect sources, definitions, completeness and quality.","Baseline: quantify the current situation.","Investigation: test plausible explanations using reproducible methods.","Recommendation: present evidence, limitations and next steps."],
      "assumptions_and_gaps":["Stakeholder understanding has not yet been validated.","No dataset has been inspected; data readiness is unknown.",f"Constraints: {payload.constraints or 'Not specified.'}",f"Time horizon: {payload.time_horizon}."],
      "requirements":requirements,"approval_required":True,
      "disclaimer":"Preliminary deterministic draft. A consultant must validate it with the client before approval."
    }

@app.post("/api/v1/data/profile")
async def profile_csv(file: UploadFile = File(...)):
    limit = int(os.getenv("MAX_UPLOAD_MB","15")) * 1024 * 1024
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(415, "Initial release accepts CSV files only.")
    raw = await file.read(limit + 1)
    if len(raw) > limit: raise HTTPException(413, "File exceeds configured size limit.")
    try:
        reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
        if not reader.fieldnames: raise ValueError()
        rows = list(reader)
    except Exception:
        raise HTTPException(400, "CSV could not be read. Check encoding and header row.")
    if len(reader.fieldnames) > 100: raise HTTPException(400, "Maximum 100 columns.")
    fields=[]
    for name in reader.fieldnames:
        vals=[r.get(name) for r in rows]
        present=[v for v in vals if v is not None and str(v).strip()]
        fields.append({"name":name,"non_empty":len(present),"missing":len(vals)-len(present),"distinct":len(set(present))})
    return {"filename":file.filename,"rows":len(rows),"columns":len(reader.fieldnames),"fields":fields}
