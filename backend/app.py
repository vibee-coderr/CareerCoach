from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from collections import Counter
from routes.auth import router as auth_router
from services.auth_service import get_current_user
from fastapi import Depends
from fastapi.responses import FileResponse, JSONResponse
from services.pdf_service import create_career_report

import os
import uuid
from datetime import datetime

from database.database import SessionLocal, engine
from database.models import (
    Base,
    InterviewResult,
    InterviewResultFeedback,
    ResumeAnalysisVersion,
    RoadmapProgress,
    UserPreference,
    UserResumeScore,
)

from utils.resume_parser import extract_text_from_pdf

from services.ai_service import analyze_resume_with_fallback
from services.groq_service import match_job_description
from services.skill_gap_service import find_skill_gap
from services.roadmap_services import generate_learning_roadmap
from services.resume_score_service import calculate_resume_score

from services.interview_service import (
    generate_first_question,
    evaluate_answer,
    generate_next_question
)


class TargetRoleInput(BaseModel):

    target_role: str


class RoadmapProgressInput(BaseModel):

    target_role: str

    skill: str

    status: str


class JobMatchInput(BaseModel):

    job_description: str

# ---------------------------------------------------
# FastAPI App
# ---------------------------------------------------

app = FastAPI(title="AI Career Coach API")
app.include_router(auth_router)
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------
# Database
# ---------------------------------------------------

Base.metadata.create_all(bind=engine)

UPLOAD_FOLDER = "uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

@app.get("/")
def home():
    return {
        "message": "AI Career Coach API Running"
    }


@app.get("/preferences")
def get_preferences(current_user=Depends(get_current_user)):
    db = SessionLocal()
    try:
        preferences = db.query(UserPreference).filter(
            UserPreference.user_id == current_user["id"]
        ).first()
        return {
            "target_role": preferences.target_role if preferences else "AI Engineer"
        }
    finally:
        db.close()


@app.put("/preferences")
def update_preferences(
    data: TargetRoleInput,
    current_user=Depends(get_current_user)
):
    target_role = data.target_role.strip()
    if not 2 <= len(target_role) <= 100:
        raise HTTPException(
            status_code=422,
            detail="Target role must be between 2 and 100 characters."
        )

    db = SessionLocal()
    try:
        preferences = db.query(UserPreference).filter(
            UserPreference.user_id == current_user["id"]
        ).first()

        if preferences:
            preferences.target_role = target_role
        else:
            db.add(UserPreference(
                user_id=current_user["id"],
                target_role=target_role
            ))

        db.commit()
        return {"target_role": target_role}
    finally:
        db.close()


@app.get("/resume-versions")
def resume_versions(current_user=Depends(get_current_user)):
    db = SessionLocal()
    try:
        versions = db.query(ResumeAnalysisVersion).filter(
            ResumeAnalysisVersion.user_id == current_user["id"]
        ).order_by(
            ResumeAnalysisVersion.created_at.desc(),
            ResumeAnalysisVersion.id.desc()
        ).limit(20).all()
        return [
            {
                "id": version.id,
                "target_role": version.target_role,
                "score": version.score,
                "skills": version.skills or [],
                "missing_skills": version.missing_skills or [],
                "created_at": version.created_at.isoformat(),
            }
            for version in versions
        ]
    finally:
        db.close()


@app.get("/resume-latest")
def resume_latest(current_user=Depends(get_current_user)):
    db = SessionLocal()
    try:
        version = db.query(ResumeAnalysisVersion).filter(
            ResumeAnalysisVersion.user_id == current_user["id"]
        ).order_by(
            ResumeAnalysisVersion.created_at.desc(),
            ResumeAnalysisVersion.id.desc()
        ).first()
        if not version:
            return {"analysis": None}
        return {
            "analysis": {
                "success": True,
                "analysis": {"skills": version.skills or []},
                "skill_gap": {"missing_skills": version.missing_skills or []},
                "resume_score": version.score,
                "resume_version_id": version.id,
                "roadmap": generate_learning_roadmap(version.missing_skills or []),
                "role": version.target_role,
            }
        }
    finally:
        db.close()


@app.get("/roadmap-progress")
def get_roadmap_progress(
    target_role: str,
    current_user=Depends(get_current_user)
):
    db = SessionLocal()
    try:
        rows = db.query(RoadmapProgress).filter(
            RoadmapProgress.user_id == current_user["id"],
            RoadmapProgress.target_role == target_role.strip()
        ).all()
        return [
            {"skill": row.skill, "status": row.status}
            for row in rows
        ]
    finally:
        db.close()


@app.put("/roadmap-progress")
def update_roadmap_progress(
    data: RoadmapProgressInput,
    current_user=Depends(get_current_user)
):
    allowed_statuses = {"not_started", "in_progress", "completed"}
    role = data.target_role.strip()
    skill = data.skill.strip()
    if not role or not skill or len(role) > 100 or len(skill) > 150:
        raise HTTPException(status_code=422, detail="A valid role and skill are required.")
    if data.status not in allowed_statuses:
        raise HTTPException(status_code=422, detail="Roadmap status is invalid.")

    db = SessionLocal()
    try:
        row = db.query(RoadmapProgress).filter(
            RoadmapProgress.user_id == current_user["id"],
            RoadmapProgress.target_role == role,
            RoadmapProgress.skill == skill
        ).first()
        if row:
            row.status = data.status
            row.updated_at = datetime.utcnow()
        else:
            row = RoadmapProgress(
                user_id=current_user["id"],
                target_role=role,
                skill=skill,
                status=data.status,
                updated_at=datetime.utcnow()
            )
            db.add(row)
        db.commit()
        return {"skill": row.skill, "status": row.status}
    finally:
        db.close()


@app.post("/match-job")
def match_job(
    data: JobMatchInput,
    current_user=Depends(get_current_user)
):
    description = data.job_description.strip()
    if len(description) < 80 or len(description) > 20000:
        raise HTTPException(
            status_code=422,
            detail="Paste a job description between 80 and 20,000 characters."
        )

    db = SessionLocal()
    try:
        resume = db.query(ResumeAnalysisVersion).filter(
            ResumeAnalysisVersion.user_id == current_user["id"]
        ).order_by(
            ResumeAnalysisVersion.created_at.desc(),
            ResumeAnalysisVersion.id.desc()
        ).first()
        if not resume:
            raise HTTPException(
                status_code=409,
                detail="Analyze your resume before matching it to a job."
            )
        skills = resume.skills or []
        role = resume.target_role
    finally:
        db.close()

    try:
        result = match_job_description(skills, role, description)
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Job matching is temporarily unavailable. Please try again."
        )
    return result


# ---------------------------------------------------
# Request Models
# ---------------------------------------------------

class InterviewStart(BaseModel):

    role: str

    skills: list

    difficulty: str

    total_questions: int

    focus_topic: str | None = None


class ChatInput(BaseModel):

    interview_id: str

    role: str

    question: str

    answer: str

    difficulty: str

    question_number: int

    total_questions: int

    focus_topic: str | None = None


# ---------------------------------------------------
# Resume Analysis
# ---------------------------------------------------

@app.post("/analyze-resume")
async def analyze_resume(
    file: UploadFile = File(...),
    role: str = Form("AI Engineer"),
    current_user=Depends(get_current_user)
):

    path = os.path.join(
        UPLOAD_FOLDER,
        file.filename
    )

    with open(path, "wb") as f:
        f.write(await file.read())

    resume_text = extract_text_from_pdf(path)

    analysis = analyze_resume_with_fallback(
        resume_text,
        role
    )

    skill_gap = find_skill_gap(
        analysis["skills"],
        role
    )

    resume_score = calculate_resume_score(skill_gap)
    roadmap = generate_learning_roadmap(
        skill_gap["missing_skills"]
    )

    db = SessionLocal()
    try:
        stored_score = db.query(UserResumeScore).filter(
            UserResumeScore.user_id == current_user["id"]
        ).first()

        if stored_score:
            stored_score.score = resume_score["score"]
        else:
            db.add(UserResumeScore(
                user_id=current_user["id"],
                score=resume_score["score"]
            ))

        version = ResumeAnalysisVersion(
            user_id=current_user["id"],
            target_role=role,
            score=resume_score["score"],
            skills=analysis.get("skills", []),
            missing_skills=skill_gap.get("missing_skills", []),
            created_at=datetime.utcnow()
        )
        db.add(version)

        for skill in skill_gap.get("missing_skills", []):
            item = db.query(RoadmapProgress).filter(
                RoadmapProgress.user_id == current_user["id"],
                RoadmapProgress.target_role == role,
                RoadmapProgress.skill == skill
            ).first()
            if not item:
                db.add(RoadmapProgress(
                    user_id=current_user["id"],
                    target_role=role,
                    skill=skill,
                    status="not_started",
                    updated_at=datetime.utcnow()
                ))

        db.commit()
        db.refresh(version)
        version_id = version.id
    finally:
        db.close()

    return {

        "success": True,

        "analysis": analysis,

        "skill_gap": skill_gap,

        "resume_score": resume_score["score"],

        "resume_version_id": version_id,

        "role": role,

        "roadmap": roadmap

    }




# ---------------------------------------------------
# Resume Score
# ---------------------------------------------------

@app.post("/resume-score")
async def resume_score(
    file: UploadFile = File(...),
    role: str = Form("AI Engineer")
):

    path = os.path.join(
        UPLOAD_FOLDER,
        file.filename
    )

    with open(path, "wb") as f:
        f.write(await file.read())

    resume_text = extract_text_from_pdf(path)

    analysis = analyze_resume_with_fallback(
        resume_text,
        role
    )

    skill_gap = find_skill_gap(
        analysis["skills"],
        role
    )

    score = calculate_resume_score(
        skill_gap
    )

    return {

        "success": True,

        "resume_score": score

    }


# ---------------------------------------------------
# Start Interview
# ---------------------------------------------------

@app.post("/start-interview")
def start_interview(data: InterviewStart):

    interview_id = str(uuid.uuid4())

    question = generate_first_question(

        data.role,

        data.skills,

        data.difficulty,

        data.focus_topic

    )

    return {

        "success": True,

        "interview_id": interview_id,

        "question_number": 1,

        "total_questions": data.total_questions,

        "data": question

    }


# ---------------------------------------------------
# Chat Interview
# ---------------------------------------------------

@app.post("/chat-interview")
def chat_interview(data: ChatInput,current_user=Depends(get_current_user)):

    evaluation = evaluate_answer(

        data.question,

        data.answer,

        data.role

    )

    db = SessionLocal()

    try:

        result = InterviewResult(
                user_id=current_user["id"],

                interview_id=data.interview_id,

                role=data.role,

                difficulty=data.difficulty,

                question_number=data.question_number,

                total_questions=data.total_questions,

                question=data.question,

                answer=data.answer,

                score=evaluation["score"],

                topic=evaluation.get(
                    "topic",
                    "General"
                )

            )
        db.add(result)
        db.flush()
        db.add(InterviewResultFeedback(
            interview_result_id=result.id,
            feedback=evaluation.get("feedback", ""),
            correct_answer=evaluation.get("correct_answer", ""),
            improvement_points=evaluation.get("improvement_points", [])
        ))

        db.commit()

    finally:

        db.close()

    current_question = data.question_number + 1

    if current_question > data.total_questions:

        return {

            "success": True,

            "completed": True,

            "evaluation": evaluation

        }

    next_question = generate_next_question(

        data.role,

        data.question,

        data.answer,

        evaluation["score"],

        data.difficulty,

        data.focus_topic

    )

    return {

        "success": True,

        "completed": False,

        "evaluation": evaluation,

        "question_number": current_question,

        "total_questions": data.total_questions,

        "next_question": next_question

    }

# ---------------------------------------------------
# Dashboard
# ---------------------------------------------------

@app.get("/dashboard")
def dashboard(
    current_user=Depends(get_current_user)
):

    db = SessionLocal()

    results = db.query(
        InterviewResult
    ).filter(
        InterviewResult.user_id == current_user["id"]
    ).order_by(
        InterviewResult.id.asc()
    ).all()

    resume_score = db.query(UserResumeScore.score).filter(
        UserResumeScore.user_id == current_user["id"]
    ).scalar()

    db.close()

    if not results:

        return {
            "total_interviews": 0,
            "average_score": 0,
            "best_topic": "-",
            "weak_topic": "-",
            "easy_count": 0,
            "medium_count": 0,
            "hard_count": 0,
            "recent_scores": [],
            "resume_score": resume_score or 0
        }

    total = len(results)

    average = round(
        sum(r.score for r in results) / total,
        2
    )

    topic_scores = {}

    for r in results:

        topic_scores.setdefault(
            r.topic,
            []
        ).append(r.score)

    topic_average = {

        topic: sum(scores)/len(scores)

        for topic, scores in topic_scores.items()

    }

    best_topic = max(
        topic_average,
        key=topic_average.get
    )

    weak_topic = min(
        topic_average,
        key=topic_average.get
    )

    difficulty_counter = Counter(
        r.difficulty for r in results
    )

    recent_scores = [

        r.score

        for r in results[-5:]

    ]

    return {

        "total_interviews": total,

        "average_score": average,

        "best_topic": best_topic,

        "weak_topic": weak_topic,

        "easy_count": difficulty_counter.get("Easy",0),

        "medium_count": difficulty_counter.get("Medium",0),

        "hard_count": difficulty_counter.get("Hard",0),

        "recent_scores": recent_scores,
        "resume_score": resume_score or 0

    }


# ---------------------------------------------------
# Progress
# ---------------------------------------------------

@app.get("/progress")
def get_progress(
    current_user=Depends(get_current_user)
):

    db = SessionLocal()

    results = db.query(
        InterviewResult
    ).filter(
        InterviewResult.user_id == current_user["id"]
    ).order_by(
        InterviewResult.id.asc()
    ).all()

    db.close()

    if not results:

        return {
            "average_score":0,
            "total_questions":0,
            "weak_topics":[],
            "strong_topics":[]
        }

    average = round(

        sum(r.score for r in results)

        / len(results),

        2

    )

    weak_topics = list(

        set(

            r.topic

            for r in results

            if r.score < 6

        )

    )

    strong_topics = list(

        set(

            r.topic

            for r in results

            if r.score >= 8

        )

    )

    return {

        "average_score":average,

        "total_questions":len(results),

        "weak_topics":weak_topics,

        "strong_topics":strong_topics

    }


# ---------------------------------------------------
# Interview History
# ---------------------------------------------------

@app.get("/history")
def history(
    current_user=Depends(get_current_user)
):

    db = SessionLocal()

    results = (

        db.query(
            InterviewResult
        )

        .filter(
            InterviewResult.user_id == current_user["id"]
        )

        .order_by(
            InterviewResult.id.desc()
        )

        .all()

    )

    feedback_rows = db.query(InterviewResultFeedback).filter(
        InterviewResultFeedback.interview_result_id.in_([row.id for row in results])
    ).all() if results else []
    feedback_by_id = {row.interview_result_id: row for row in feedback_rows}

    db.close()

    return [

        {

            "id":r.id,

            "role":r.role,

            "difficulty":r.difficulty,

            "question_number":r.question_number,

            "total_questions":r.total_questions,

            "question":r.question,

            "score":r.score,

            "topic":r.topic,

            "answer":r.answer,

            "feedback":feedback_by_id[r.id].feedback if r.id in feedback_by_id else "",

            "correct_answer":feedback_by_id[r.id].correct_answer if r.id in feedback_by_id else "",

            "improvement_points":feedback_by_id[r.id].improvement_points if r.id in feedback_by_id else []

        }

        for r in results

    ]

# ---------------------------------------------------
# Interview Summary
# ---------------------------------------------------

@app.get("/summary")
def summary(current_user=Depends(get_current_user)):
    db = SessionLocal()

    results = db.query(
    InterviewResult).filter(InterviewResult.user_id == current_user["id"]).all()

    db.close()

    if not results:

        return {

            "message": "No interview history"

        }

    total = len(results)

    average = round(

        sum(r.score for r in results)

        / total,

        2

    )

    strong_topics = list(

        set(

            r.topic

            for r in results

            if r.score >= 8

        )

    )

    weak_topics = list(

        set(

            r.topic

            for r in results

            if r.score < 6

        )

    )

    best_score = max(
        r.score
        for r in results
    )

    return {

        "total_questions": total,

        "average_score": average,

        "highest_score": best_score,

        "strong_topics": strong_topics,

        "weak_topics": weak_topics

    }

@app.get("/download-report")
def download_report(current_user=Depends(get_current_user)):

    db = SessionLocal()
    results = db.query(InterviewResult).filter(InterviewResult.user_id == current_user["id"]).all()

    if not results:

        db.close()

        return JSONResponse(
            status_code=404,
            content={"message": "No interview history found."}
        )

    total_questions = len(results)

    average_score = round(
        sum(r.score for r in results) / total_questions,
        2
    )

    strong_topics = list(
        set(
            r.topic
            for r in results
            if r.score >= 8
        )
    )

    weak_topics = list(
        set(
            r.topic
            for r in results
            if r.score < 6
        )
    )

    summary = {
        "total_questions": total_questions,
        "average_score": average_score,
        "strong_topics": strong_topics,
        "weak_topics": weak_topics
    }

    progress = {
        "total_questions": total_questions,
        "average_score": average_score
    }

    filename = "AI_Career_Report.pdf"

    create_career_report(
        filename,
        summary,
        progress,
        results
    )

    db.close()

    return FileResponse(
        path=os.path.abspath(filename),
        filename="AI_Career_Report.pdf",
        media_type="application/pdf"
    )

# ---------------------------------------------------
# Clear History
# ---------------------------------------------------

@app.delete("/clear-history")
def clear_history(
    current_user=Depends(get_current_user)
):

    db = SessionLocal()

    result_ids = [row[0] for row in db.query(
        InterviewResult.id
    ).filter(
        InterviewResult.user_id == current_user["id"]
    ).all()]

    if result_ids:
        db.query(InterviewResultFeedback).filter(
            InterviewResultFeedback.interview_result_id.in_(result_ids)
        ).delete(synchronize_session=False)

    db.query(

        InterviewResult

    ).filter(

        InterviewResult.user_id == current_user["id"]

    ).delete()

    db.commit()

    db.close()

    return {

        "success":True,

        "message":"Interview history cleared."

    }
