from datetime import datetime
from sqlalchemy import String, Integer, Float, ForeignKey, JSON, DateTime, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import Optional, List

from .database import Base


class Region(Base):
    __tablename__ = "regions"
    id: Mapped[int] = mapped_column(primary_key=True)
    country: Mapped[str] = mapped_column(String(64))
    state: Mapped[str] = mapped_column(String(128))
    district: Mapped[str] = mapped_column(String(128))
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    youth_population: Mapped[int] = mapped_column(Integer, default=0)
    metrics: Mapped[dict] = mapped_column(JSON, default=dict)


class Youth(Base):
    __tablename__ = "youth"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(128))
    age: Mapped[int] = mapped_column(Integer)
    gender: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    region_id: Mapped[Optional[int]] = mapped_column(ForeignKey("regions.id"), nullable=True)
    languages: Mapped[list] = mapped_column(JSON, default=list)
    raw_intake: Mapped[str] = mapped_column(Text, default="")
    skill_dna: Mapped[dict] = mapped_column(JSON, default=dict)
    barriers: Mapped[dict] = mapped_column(JSON, default=dict)
    routes: Mapped[list] = mapped_column(JSON, default=list)
    work_readiness: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    region: Mapped[Optional["Region"]] = relationship(lazy="joined")


class Employer(Base):
    __tablename__ = "employers"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(128))
    industry: Mapped[str] = mapped_column(String(128))
    region_id: Mapped[Optional[int]] = mapped_column(ForeignKey("regions.id"), nullable=True)
    trust_score: Mapped[float] = mapped_column(Float, default=70.0)
    flexibility: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    region: Mapped[Optional["Region"]] = relationship(lazy="joined")
    roles: Mapped[List["Role"]] = relationship(back_populates="employer", lazy="selectin")


class Role(Base):
    __tablename__ = "roles"
    id: Mapped[int] = mapped_column(primary_key=True)
    employer_id: Mapped[int] = mapped_column(ForeignKey("employers.id"))
    title: Mapped[str] = mapped_column(String(128))
    raw_description: Mapped[str] = mapped_column(Text, default="")
    structured: Mapped[dict] = mapped_column(JSON, default=dict)  # cleaned + decomposed
    salary_min: Mapped[int] = mapped_column(Integer, default=0)
    salary_max: Mapped[int] = mapped_column(Integer, default=0)
    must_have_skills: Mapped[list] = mapped_column(JSON, default=list)
    trainable_skills: Mapped[list] = mapped_column(JSON, default=list)
    languages: Mapped[list] = mapped_column(JSON, default=list)
    bias_warnings: Mapped[list] = mapped_column(JSON, default=list)
    pool_lift: Mapped[dict] = mapped_column(JSON, default=dict)  # before/after eligible candidates
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    employer: Mapped["Employer"] = relationship(back_populates="roles", lazy="joined")


class TrainingProvider(Base):
    __tablename__ = "training_providers"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(128))
    region_id: Mapped[Optional[int]] = mapped_column(ForeignKey("regions.id"), nullable=True)
    skills_offered: Mapped[list] = mapped_column(JSON, default=list)
    duration_days: Mapped[int] = mapped_column(Integer, default=14)
    cost: Mapped[int] = mapped_column(Integer, default=0)
    placement_rate: Mapped[float] = mapped_column(Float, default=0.5)


class AgentRun(Base):
    __tablename__ = "agent_runs"
    id: Mapped[int] = mapped_column(primary_key=True)
    youth_id: Mapped[Optional[int]] = mapped_column(ForeignKey("youth.id"), nullable=True)
    role_id: Mapped[Optional[int]] = mapped_column(ForeignKey("roles.id"), nullable=True)
    agent: Mapped[str] = mapped_column(String(64))
    input: Mapped[dict] = mapped_column(JSON, default=dict)
    output: Mapped[dict] = mapped_column(JSON, default=dict)
    duration_ms: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
