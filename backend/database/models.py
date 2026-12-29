from sqlalchemy.orm import declarative_base, relationship
from sqlalchemy import Column, DateTime, ForeignKey, Integer, JSON, String, UniqueConstraint

Base = declarative_base()


class User(Base):

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    username = Column(String, unique=True, index=True)

    email = Column(String, unique=True, index=True)

    hashed_password = Column(String)

    interviews = relationship(
        "InterviewResult",
        back_populates="user",
        cascade="all, delete"
    )


class InterviewResult(Base):

    __tablename__ = "interview_results"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id")
    )

    interview_id = Column(String)

    role = Column(String)

    difficulty = Column(String)

    question_number = Column(Integer)

    total_questions = Column(Integer)

    question = Column(String)

    answer = Column(String)

    score = Column(Integer)

    topic = Column(String)

    user = relationship(
        "User",
        back_populates="interviews"
    )


class UserResumeScore(Base):

    __tablename__ = "user_resume_scores"

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        primary_key=True
    )

    score = Column(Integer, nullable=False, default=0)


class UserPreference(Base):

    __tablename__ = "user_preferences"

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        primary_key=True
    )

    target_role = Column(String(100), nullable=False, default="AI Engineer")


class ResumeAnalysisVersion(Base):

    __tablename__ = "resume_analysis_versions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    target_role = Column(String(100), nullable=False)
    score = Column(Integer, nullable=False)
    skills = Column(JSON, nullable=False, default=list)
    missing_skills = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime, nullable=False)


class RoadmapProgress(Base):

    __tablename__ = "roadmap_progress"
    __table_args__ = (
        UniqueConstraint("user_id", "target_role", "skill", name="uq_roadmap_user_role_skill"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    target_role = Column(String(100), nullable=False)
    skill = Column(String(150), nullable=False)
    status = Column(String(20), nullable=False, default="not_started")
    updated_at = Column(DateTime, nullable=False)


class InterviewResultFeedback(Base):

    __tablename__ = "interview_result_feedback"

    interview_result_id = Column(
        Integer,
        ForeignKey("interview_results.id", ondelete="CASCADE"),
        primary_key=True
    )
    feedback = Column(String, nullable=False, default="")
    correct_answer = Column(String, nullable=False, default="")
    improvement_points = Column(JSON, nullable=False, default=list)


class PasswordResetToken(Base):

    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    token_hash = Column(String(64), nullable=False, unique=True, index=True)
    expires_at = Column(DateTime, nullable=False)
    used_at = Column(DateTime, nullable=True)
