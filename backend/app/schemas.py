from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, Field, ConfigDict


class RegionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    country: str
    state: str
    district: str
    lat: float
    lng: float
    youth_population: int
    metrics: dict


class YouthIntake(BaseModel):
    name: str
    age: int
    gender: Optional[str] = None
    region_id: Optional[int] = None
    languages: List[str] = []
    intake_text: str = Field(..., description="Free-form description of daily activities, abilities, goals.")


class SkillEvidence(BaseModel):
    skill: str
    confidence: float
    evidence: str
    formal_label: Optional[str] = None


class SkillDNA(BaseModel):
    detected: List[SkillEvidence]
    invisible_translation: List[dict]
    summary: str
    work_readiness: float


class Barrier(BaseModel):
    code: str
    severity: str  # low | med | high
    note: str


class Route(BaseModel):
    title: str
    sector: str
    skill_match: float
    time_to_income_days: int
    expected_income_min: int
    expected_income_max: int
    cost: int
    distance_km: float
    automation_risk: str
    confidence: float
    missing_skills: List[str]
    bridge_steps: List[str]
    why: str


class YouthProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    age: int
    gender: Optional[str]
    region: Optional[RegionOut] = None
    languages: list
    skill_dna: dict
    barriers: dict
    routes: list
    work_readiness: float
    created_at: datetime


class RolePost(BaseModel):
    employer_id: int
    title: str
    raw_description: str
    salary_min: int = 0
    salary_max: int = 0


class RoleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    employer_id: int
    title: str
    raw_description: str
    structured: dict
    salary_min: int
    salary_max: int
    must_have_skills: list
    trainable_skills: list
    languages: list
    bias_warnings: list
    pool_lift: dict
    created_at: datetime


class EmployerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    industry: str
    region: Optional[RegionOut] = None
    trust_score: float
    flexibility: dict


class CandidateMatch(BaseModel):
    youth_id: int
    name: str
    age: int
    region: str
    direct_match: float
    bridge_match: float
    bridge_days: int
    missing_skills: List[str]
    why: str


class AgentEvent(BaseModel):
    agent: str
    status: str  # running | done | error
    message: str
    payload: Optional[Any] = None
