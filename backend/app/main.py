import csv
import io
import os
import time
from collections import defaultdict
from typing import Literal

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from starlette.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field, field_validator

APP_ENV = os.getenv("AURA_ENV", "development").lower()
if APP_ENV in {"production", "prod"}:
    raise RuntimeError("The local FastAPI service is not approved for production exposure.")
MAX_UPLOAD_MB = min(max(int(os.getenv("MAX_UPLOAD_MB", "15")), 1), 25)
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024
MAX_CSV_ROWS = 100_000
MAX_CSV_COLUMNS = 100
RATE_LIMIT_REQUESTS = 60
RATE_LIMIT_WINDOW_SECONDS = 60

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "AURA_ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

app = FastAPI(
    title="AURA API",
    version="0.1.1",
    description="Local development API. Not intended for public production exposure."
)

# This API is a local deterministic development service, not the production
# Netlify AI backend. Restrict browser origins and accepted Host headers.
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
    allow_credentials=False
)
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=["localhost", "127.0.0.1", "api"]
)

_request_windows = defaultdict(list)
_last_prune = 0.0


@app.middleware("http")
async def local_rate_limit(request: Request, call_next):
    global _last_prune
    if request.method == "POST":
        raw_length = request.headers.get("content-length")
        if raw_length is None:
            return JSONResponse(status_code=411, content={"detail": "Content-Length header is required."})
        try:
            content_length = int(raw_length)
        except ValueError:
            return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length header."})
        body_limit = MAX_UPLOAD_BYTES + 1_048_576 if request.url.path == "/api/v1/data/profile" else 32_768
        if content_length < 0 or content_length > body_limit:
            return JSONResponse(status_code=413, content={"detail": "Request body exceeds the configured size limit."})
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS
    window = [stamp for stamp in _request_windows[client_ip] if stamp > cutoff]

    if len(window) >= RATE_LIMIT_REQUESTS:
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many requests. Try again shortly."},
            headers={"Retry-After": str(RATE_LIMIT_WINDOW_SECONDS)}
        )

    window.append(now)
    _request_windows[client_ip] = window

    if now - _last_prune > 300:
        for key in list(_request_windows):
            recent = [stamp for stamp in _request_windows[key] if stamp > cutoff]
            if recent:
                _request_windows[key] = recent
            else:
                _request_windows.pop(key, None)
        _last_prune = now

    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


class DiscoveryInput(BaseModel):
    company_name: str = Field(min_length=1, max_length=160)
    industry: str = Field(min_length=1, max_length=120)
    challenge: str = Field(min_length=20, max_length=5000)
    desired_outcome: str = Field(min_length=10, max_length=2000)
    constraints: str = Field(default="", max_length=2000)
    time_horizon: Literal["30 days", "90 days", "6 months", "12 months", "To be defined"] = "To be defined"

    @field_validator("company_name", "industry", "challenge", "desired_outcome", "constraints")
    @classmethod
    def strip_text(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Field cannot be blank.")
        return normalized


@app.get("/health")
def health():
    return {"status": "ok", "service": "aura-api", "version": "0.1.1", "environment": APP_ENV}


@app.post("/api/v1/translation")
def translate(payload: DiscoveryInput):
    # Deterministic development baseline; never presented as an LLM agent.
    requirements = [
        {"id": "BR-001", "title": "Business outcome definition", "category": "business", "priority": "high",
         "description": f"Agree on an observable outcome linked to: {payload.desired_outcome}"},
        {"id": "DR-001", "title": "Data availability assessment", "category": "data", "priority": "high",
         "description": "Inventory relevant datasets, field definitions, time coverage and data quality."},
        {"id": "AR-001", "title": "Baseline and segmentation", "category": "technical", "priority": "high",
         "description": "Produce a reproducible baseline and assess relevant business segments."},
        {"id": "GR-001", "title": "Consultant approval", "category": "governance", "priority": "high",
         "description": "Require consultant review before execution or external action."}
    ]
    return {
        "business_summary": f"{payload.company_name} operates in {payload.industry}. Stated challenge: {payload.challenge}",
        "problem_statement": f"Determine the drivers and business implications of the challenge, then evaluate evidence-backed options aligned with: {payload.desired_outcome}",
        "objectives": ["Clarify and measure the business challenge.", "Define measurable progress toward the desired outcome.", "Establish a baseline and success criteria before implementation."],
        "analytical_questions": ["Which KPI best represents the problem, and how is it calculated?", "How has the KPI changed over time?", "Can results be segmented by product, location, customer, channel or process?", "What decision will management make differently after the analysis?"],
        "data_requirements": ["Dated business events or transaction records.", "Stable identifiers for relevant entities.", "KPI definitions and calculation rules.", "Dimensions needed to compare segments and time periods."],
        "proposed_approach": ["Discovery: validate context, stakeholders and decisions.", "Data readiness: inspect sources, definitions, completeness and quality.", "Baseline: quantify the current situation.", "Investigation: test plausible explanations using reproducible methods.", "Recommendation: present evidence, limitations and next steps."],
        "assumptions_and_gaps": ["Stakeholder understanding has not yet been validated.", "No dataset has been inspected; data readiness is unknown.", f"Constraints: {payload.constraints or 'Not specified.'}", f"Time horizon: {payload.time_horizon}."],
        "requirements": requirements,
        "approval_required": True,
        "disclaimer": "Preliminary deterministic draft. A consultant must validate it with the client before approval."
    }


@app.post("/api/v1/data/profile")
async def profile_csv(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(415, "Initial release accepts CSV files only.")

    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    await file.close()
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "File exceeds configured size limit.")

    try:
        csv.field_size_limit(1_000_000)
        reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""))
        headers = reader.fieldnames
        if not headers or len(headers) > MAX_CSV_COLUMNS:
            raise ValueError("Invalid number of columns.")
        if any(not name or not name.strip() for name in headers):
            raise ValueError("Blank column name.")
        if len(set(headers)) != len(headers):
            raise ValueError("Duplicate column names.")

        non_empty = {name: 0 for name in headers}
        missing = {name: 0 for name in headers}
        distinct = {name: set() for name in headers}
        row_count = 0

        for row in reader:
            row_count += 1
            if row_count > MAX_CSV_ROWS:
                raise HTTPException(413, f"CSV exceeds the {MAX_CSV_ROWS} row limit.")
            for name in headers:
                value = row.get(name)
                if value is None or not str(value).strip():
                    missing[name] += 1
                else:
                    non_empty[name] += 1
                    distinct[name].add(value)

    except HTTPException:
        raise
    except (UnicodeDecodeError, csv.Error, ValueError):
        raise HTTPException(400, "CSV could not be read. Check encoding, headers and field sizes.")

    fields = [
        {"name": name, "non_empty": non_empty[name], "missing": missing[name], "distinct": len(distinct[name])}
        for name in headers
    ]
    return {
        "filename": os.path.basename(file.filename),
        "rows": row_count,
        "columns": len(headers),
        "fields": fields
    }
