import json
import os
import uuid
from pathlib import Path
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session, joinedload

from agents.matching_agent import (
    refresh_existing_match,
    run_full_matching_engine,
    run_matching_for_found_item,
    run_matching_for_lost_item,
)
from agents.recovery_agent import (
    RecoveryError,
    complete_recovery,
    initiate_recovery,
    schedule_handover,
)
from agents.verification_agent import (
    VerificationError,
    get_or_generate_verification,
    submit_verification_answers,
)
from agents.vision_agent import VisionAgentError, analyze_item_image
from database import Base, engine, ensure_schema_columns, get_db
from models import (
    FoundItem,
    LostItem,
    Notification,
    OwnershipVerification,
    PotentialMatch,
    RecoveryRecord,
)
from schemas import (
    DashboardStatsOut,
    FoundItemOut,
    LostItemOut,
    MatchOut,
    MatchRunResponse,
    NotificationOut,
    RecoveryRecordOut,
    RecoveryScheduleIn,
    VerificationGenerateIn,
    VerificationOut,
    VerificationStatusOut,
    VerificationSubmitIn,
    VisionAnalysisResult,
)

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=BASE_DIR / ".env")
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}

# Create all SQLite tables on startup and apply lightweight column migrations
Base.metadata.create_all(bind=engine)
ensure_schema_columns()

app = FastAPI(
    title="The Lost & Found Detective API",
    description="FastAPI + SQLite + Gemini Vision backend for campus lost & found recovery.",
    version="1.0.0",
)


def _get_cors_origins() -> List[str]:
    default_origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    configured: List[str] = []
    raw_origins = os.getenv("CORS_ORIGINS", "")
    frontend_url = os.getenv("FRONTEND_URL", "")
    for item in [*(raw_origins.split(",")), frontend_url]:
        cleaned = item.strip().rstrip("/")
        if cleaned and cleaned not in configured:
            configured.append(cleaned)
    for origin in default_origins:
        if origin not in configured:
            configured.append(origin)
    return configured


app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


def _save_uploaded_image(image: UploadFile) -> tuple[Path, str]:
    suffix = Path(image.filename or "").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        if image.content_type == "image/png":
            suffix = ".png"
        elif image.content_type == "image/webp":
            suffix = ".webp"
        else:
            suffix = ".jpg"

    filename = f"{uuid.uuid4().hex}{suffix}"
    destination = UPLOAD_DIR / filename

    try:
        contents = image.file.read()
        if not contents:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded image file is empty.",
            )
        destination.write_bytes(contents)
    except HTTPException:
        raise
    except OSError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Could not save uploaded image: {exc}",
        ) from exc

    return destination, f"/uploads/{filename}"


def _parse_ai_analysis(raw_json: Optional[str]) -> Optional[VisionAnalysisResult]:
    if not raw_json:
        return None
    try:
        return VisionAnalysisResult.model_validate(json.loads(raw_json))
    except Exception:
        return None


def _serialize_lost_item(
    item: LostItem, ai_error: Optional[str] = None
) -> LostItemOut:
    return LostItemOut(
        id=item.id,
        item_name=item.item_name,
        category=item.category,
        description=item.description,
        brand=item.brand,
        color=item.color,
        location=item.location,
        date_time=item.date_time,
        image_path=item.image_path,
        reporter_name=item.reporter_name,
        reporter_contact=item.reporter_contact,
        status=item.status,
        ai_analysis=_parse_ai_analysis(item.ai_analysis_json),
        ai_description=item.ai_description,
        ai_error=ai_error,
        created_at=item.created_at,
    )


def _serialize_found_item(
    item: FoundItem, ai_error: Optional[str] = None
) -> FoundItemOut:
    return FoundItemOut(
        id=item.id,
        item_name=item.item_name,
        category=item.category,
        description=item.description,
        brand=item.brand,
        color=item.color,
        location=item.location,
        date_time=item.date_time,
        image_path=item.image_path,
        reporter_name=item.reporter_name,
        reporter_contact=item.reporter_contact,
        status=item.status,
        ai_analysis=_parse_ai_analysis(item.ai_analysis_json),
        ai_description=item.ai_description,
        ai_error=ai_error,
        created_at=item.created_at,
    )


def _parse_json_list(raw_json: Optional[str]) -> List[str]:
    if not raw_json:
        return []
    try:
        parsed = json.loads(raw_json)
        return [str(item) for item in parsed] if isinstance(parsed, list) else []
    except Exception:
        return []


def _serialize_verification(ver: OwnershipVerification) -> VerificationOut:
    return VerificationOut(
        id=ver.id,
        match_id=ver.match_id,
        claimant_id=ver.claimant_id,
        questions=_parse_json_list(ver.questions),
        submitted_answers=_parse_json_list(ver.submitted_answers),
        verification_status=ver.verification_status,
        verification_score=ver.verification_score,
        attempts_count=ver.attempts_count,
        max_attempts=ver.max_attempts,
        verification_note=ver.verification_note,
        created_at=ver.created_at,
        updated_at=ver.updated_at,
    )


def _serialize_recovery(rec: RecoveryRecord) -> RecoveryRecordOut:
    lost_item = rec.match.lost_item if rec.match else None
    found_item = rec.match.found_item if rec.match else None
    return RecoveryRecordOut(
        id=rec.id,
        match_id=rec.match_id,
        verification_id=rec.verification_id,
        handover_location=rec.handover_location,
        scheduled_time=rec.scheduled_time,
        recovery_status=rec.recovery_status,
        pickup_code=rec.pickup_code,
        lost_item_name=lost_item.item_name if lost_item else None,
        found_item_name=found_item.item_name if found_item else None,
        owner_name=lost_item.reporter_name if lost_item else None,
        image_path=(
            found_item.image_path
            if found_item and found_item.image_path
            else (lost_item.image_path if lost_item else None)
        ),
        created_at=rec.created_at,
        updated_at=rec.updated_at,
    )


def _serialize_match(match: PotentialMatch) -> MatchOut:
    questions: List[str] = []
    if match.verifications:
        questions = _parse_json_list(match.verifications[-1].questions)

    matching_features = _parse_json_list(match.matching_features_json)
    differences = _parse_json_list(match.differences_json)

    return MatchOut(
        id=match.id,
        lost_item_id=match.lost_item_id,
        found_item_id=match.found_item_id,
        lost_item=_serialize_lost_item(match.lost_item) if match.lost_item else None,
        found_item=_serialize_found_item(match.found_item) if match.found_item else None,
        match_score=match.confidence_score,
        confidence_score=match.confidence_score,
        visual_similarity=match.visual_similarity,
        description_similarity=match.description_similarity,
        location_compatibility=match.location_compatibility,
        timestamp_compatibility=match.timestamp_compatibility,
        matching_features=matching_features,
        differences=differences,
        explanation=match.ai_explanation,
        ai_explanation=match.ai_explanation,
        status=match.verification_status,
        verification_status=match.verification_status,
        recovery_stage=(
            match.recovery_record.recovery_status
            if match.recovery_record
            else match.verification_status
        ),
        meetup_spot=(
            match.recovery_record.handover_location
            if match.recovery_record
            else None
        ),
        pickup_code=match.recovery_record.pickup_code if match.recovery_record else None,
        verification_questions=questions,
        created_at=match.created_at,
        updated_at=match.updated_at,
    )


def _load_recovery_with_relations(db: Session, recovery_id: int) -> Optional[RecoveryRecord]:
    return (
        db.query(RecoveryRecord)
        .options(
            joinedload(RecoveryRecord.match).joinedload(PotentialMatch.lost_item),
            joinedload(RecoveryRecord.match).joinedload(PotentialMatch.found_item),
        )
        .filter(RecoveryRecord.id == recovery_id)
        .first()
    )


def _load_match_with_relations(db: Session, match_id: int) -> Optional[PotentialMatch]:
    return (
        db.query(PotentialMatch)
        .options(
            joinedload(PotentialMatch.lost_item),
            joinedload(PotentialMatch.found_item),
            joinedload(PotentialMatch.recovery_record),
            joinedload(PotentialMatch.verifications),
        )
        .filter(PotentialMatch.id == match_id)
        .first()
    )


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "lost-and-found-detective-api"}


@app.post(
    "/api/lost-items",
    response_model=LostItemOut,
    status_code=status.HTTP_201_CREATED,
)
def create_lost_item(
    item_name: str = Form(...),
    category: str = Form(...),
    description: str = Form(""),
    brand: str = Form("Unspecified"),
    color: str = Form("Not specified"),
    location: str = Form(...),
    date_time: str = Form(...),
    private_ownership_details: Optional[str] = Form(None),
    reporter_name: str = Form("Campus User"),
    reporter_contact: str = Form("student@campus.edu"),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    image_path_str: Optional[str] = None
    ai_analysis: Optional[VisionAnalysisResult] = None
    ai_error: Optional[str] = None

    if image and image.filename:
        saved_file, image_path_str = _save_uploaded_image(image)
        try:
            ai_analysis = analyze_item_image(
                saved_file,
                mime_type=image.content_type,
                context_hint=f"{item_name} ({category}, {color}) - {description}",
            )
        except VisionAgentError as exc:
            ai_error = str(exc)

    lost_item = LostItem(
        item_name=item_name.strip(),
        category=category.strip(),
        description=description.strip(),
        brand=(brand or "Unspecified").strip(),
        color=color.strip(),
        location=location.strip(),
        date_time=date_time.strip(),
        image_path=image_path_str,
        private_ownership_details=(private_ownership_details or "").strip() or None,
        reporter_name=(reporter_name or "Campus User").strip(),
        reporter_contact=(reporter_contact or "student@campus.edu").strip(),
        status="open",
        ai_analysis_json=ai_analysis.model_dump_json() if ai_analysis else None,
        ai_description=ai_analysis.description if ai_analysis else None,
    )
    db.add(lost_item)
    db.commit()
    db.refresh(lost_item)

    # Automatically run Matching Agent against existing found items
    try:
        run_matching_for_lost_item(db, lost_item)
    except Exception:
        pass

    return _serialize_lost_item(lost_item, ai_error=ai_error)


@app.post(
    "/api/found-items",
    response_model=FoundItemOut,
    status_code=status.HTTP_201_CREATED,
)
def create_found_item(
    description: str = Form(""),
    location: str = Form(...),
    date_time: str = Form(...),
    identifying_details: Optional[str] = Form(None),
    item_name: Optional[str] = Form(None),
    category: Optional[str] = Form(None),
    brand: Optional[str] = Form(None),
    color: Optional[str] = Form(None),
    reporter_name: str = Form("Finder Volunteer"),
    reporter_contact: str = Form("finder@campus.edu"),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    image_path_str: Optional[str] = None
    ai_analysis: Optional[VisionAnalysisResult] = None
    ai_error: Optional[str] = None

    if image and image.filename:
        saved_file, image_path_str = _save_uploaded_image(image)
        try:
            ai_analysis = analyze_item_image(
                saved_file,
                mime_type=image.content_type,
                context_hint=description,
            )
        except VisionAgentError as exc:
            ai_error = str(exc)

    resolved_name = (
        (item_name or "").strip()
        or (ai_analysis.item_name if ai_analysis else "")
        or description.strip().split(".")[0][:60]
        or "Found Campus Item"
    )
    resolved_category = (
        (category or "").strip()
        or (ai_analysis.category if ai_analysis else "")
        or "Other"
    )
    resolved_brand = (
        (brand or "").strip()
        or (ai_analysis.brand if ai_analysis else "")
        or "Unknown"
    )
    resolved_color = (
        (color or "").strip()
        or (ai_analysis.color if ai_analysis else "")
        or "Not specified"
    )

    found_item = FoundItem(
        item_name=resolved_name,
        category=resolved_category,
        description=description.strip(),
        brand=resolved_brand,
        color=resolved_color,
        location=location.strip(),
        date_time=date_time.strip(),
        image_path=image_path_str,
        identifying_details=(identifying_details or "").strip() or None,
        reporter_name=(reporter_name or "Finder Volunteer").strip(),
        reporter_contact=(reporter_contact or "finder@campus.edu").strip(),
        status="open",
        ai_analysis_json=ai_analysis.model_dump_json() if ai_analysis else None,
        ai_description=ai_analysis.description if ai_analysis else None,
    )
    db.add(found_item)
    db.commit()
    db.refresh(found_item)

    # Automatically run Matching Agent against existing lost items
    try:
        run_matching_for_found_item(db, found_item)
    except Exception:
        pass

    return _serialize_found_item(found_item, ai_error=ai_error)


@app.get("/api/lost-items", response_model=List[LostItemOut])
def list_lost_items(db: Session = Depends(get_db)):
    items = db.query(LostItem).order_by(LostItem.created_at.desc(), LostItem.id.desc()).all()
    return [_serialize_lost_item(item) for item in items]


@app.get("/api/found-items", response_model=List[FoundItemOut])
def list_found_items(db: Session = Depends(get_db)):
    items = db.query(FoundItem).order_by(FoundItem.created_at.desc(), FoundItem.id.desc()).all()
    return [_serialize_found_item(item) for item in items]


@app.post("/api/matches/run", response_model=MatchRunResponse)
def run_matches(db: Session = Depends(get_db)):
    created = run_full_matching_engine(db)
    all_matches = list_matches(db)
    return MatchRunResponse(
        new_matches_created=len(created),
        total_matches=len(all_matches),
        matches=all_matches,
    )


@app.get("/api/matches", response_model=List[MatchOut])
def list_matches(db: Session = Depends(get_db)):
    matches = (
        db.query(PotentialMatch)
        .options(
            joinedload(PotentialMatch.lost_item),
            joinedload(PotentialMatch.found_item),
            joinedload(PotentialMatch.recovery_record),
            joinedload(PotentialMatch.verifications),
        )
        .order_by(PotentialMatch.confidence_score.desc(), PotentialMatch.id.desc())
        .all()
    )
    return [_serialize_match(match) for match in matches]


@app.get("/api/matches/{match_id}", response_model=MatchOut)
def get_match(match_id: int, db: Session = Depends(get_db)):
    match = _load_match_with_relations(db, match_id)
    if not match:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Match {match_id} not found.",
        )
    return _serialize_match(match)


@app.post("/api/matches/{match_id}/refresh", response_model=MatchOut)
def refresh_match(match_id: int, db: Session = Depends(get_db)):
    match = _load_match_with_relations(db, match_id)
    if not match:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Match {match_id} not found.",
        )
    refresh_existing_match(db, match)
    refreshed = _load_match_with_relations(db, match_id)
    return _serialize_match(refreshed)


@app.post("/api/verification/{match_id}/generate", response_model=VerificationOut)
def generate_verification(
    match_id: int,
    payload: Optional[VerificationGenerateIn] = None,
    db: Session = Depends(get_db),
):
    claimant_id = payload.claimant_id if payload else "campus-claimant"
    try:
        ver = get_or_generate_verification(db, match_id, claimant_id=claimant_id)
        return _serialize_verification(ver)
    except VerificationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@app.get("/api/verification/{match_id}", response_model=VerificationOut)
def get_verification(match_id: int, db: Session = Depends(get_db)):
    ver = (
        db.query(OwnershipVerification)
        .filter(OwnershipVerification.match_id == match_id)
        .first()
    )
    if not ver:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Verification for match {match_id} has not been generated yet.",
        )
    return _serialize_verification(ver)


@app.post("/api/verification/{match_id}/submit", response_model=VerificationOut)
def submit_verification(
    match_id: int,
    payload: VerificationSubmitIn,
    db: Session = Depends(get_db),
):
    try:
        ver = submit_verification_answers(
            db,
            match_id=match_id,
            answers=payload.answers,
            claimant_id=payload.claimant_id,
        )
        return _serialize_verification(ver)
    except VerificationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@app.get("/api/verification/{match_id}/status", response_model=VerificationStatusOut)
def get_verification_status(match_id: int, db: Session = Depends(get_db)):
    match = db.query(PotentialMatch).filter(PotentialMatch.id == match_id).first()
    if not match:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Match {match_id} not found.",
        )
    ver = (
        db.query(OwnershipVerification)
        .filter(OwnershipVerification.match_id == match_id)
        .first()
    )
    if not ver:
        return VerificationStatusOut(
            match_id=match_id,
            verification_status="pending",
            verification_score=0,
            attempts_count=0,
            max_attempts=3,
            can_initiate_recovery=False,
            verification_note="Verification questions not generated yet.",
        )
    return VerificationStatusOut(
        match_id=match_id,
        verification_status=ver.verification_status,
        verification_score=ver.verification_score,
        attempts_count=ver.attempts_count,
        max_attempts=ver.max_attempts,
        can_initiate_recovery=ver.verification_status == "approved",
        verification_note=ver.verification_note,
    )


@app.get("/api/dashboard/stats", response_model=DashboardStatsOut)
def get_dashboard_stats(db: Session = Depends(get_db)):
    total_lost = db.query(LostItem).count()
    total_found = db.query(FoundItem).count()
    potential_matches = (
        db.query(PotentialMatch)
        .filter(~PotentialMatch.verification_status.in_(["Rejected", "rejected"]))
        .count()
    )
    successfully_recovered = (
        db.query(RecoveryRecord)
        .filter(RecoveryRecord.recovery_status == "recovered")
        .count()
    )
    return DashboardStatsOut(
        total_lost_items=total_lost,
        total_found_items=total_found,
        potential_matches=potential_matches,
        successfully_recovered=successfully_recovered,
    )


@app.post(
    "/api/recovery/{match_id}/initiate",
    response_model=RecoveryRecordOut,
    status_code=status.HTTP_201_CREATED,
)
def initiate_recovery_endpoint(match_id: int, db: Session = Depends(get_db)):
    try:
        rec = initiate_recovery(db, match_id)
        return _serialize_recovery(_load_recovery_with_relations(db, rec.id))
    except RecoveryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@app.put("/api/recovery/{recovery_id}/schedule", response_model=RecoveryRecordOut)
def schedule_recovery_endpoint(
    recovery_id: int,
    payload: RecoveryScheduleIn,
    db: Session = Depends(get_db),
):
    try:
        schedule_handover(
            db,
            recovery_id=recovery_id,
            handover_location=payload.handover_location,
            scheduled_time=payload.scheduled_time,
        )
        return _serialize_recovery(_load_recovery_with_relations(db, recovery_id))
    except RecoveryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@app.put("/api/recovery/{recovery_id}/complete", response_model=RecoveryRecordOut)
def complete_recovery_endpoint(recovery_id: int, db: Session = Depends(get_db)):
    try:
        complete_recovery(db, recovery_id=recovery_id)
        return _serialize_recovery(_load_recovery_with_relations(db, recovery_id))
    except RecoveryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@app.get("/api/recovery", response_model=List[RecoveryRecordOut])
def list_recovery_records(db: Session = Depends(get_db)):
    records = (
        db.query(RecoveryRecord)
        .options(
            joinedload(RecoveryRecord.match).joinedload(PotentialMatch.lost_item),
            joinedload(RecoveryRecord.match).joinedload(PotentialMatch.found_item),
        )
        .order_by(RecoveryRecord.updated_at.desc(), RecoveryRecord.id.desc())
        .all()
    )
    return [_serialize_recovery(rec) for rec in records]


@app.get("/api/recovery/{recovery_id}", response_model=RecoveryRecordOut)
def get_recovery_record(recovery_id: int, db: Session = Depends(get_db)):
    rec = _load_recovery_with_relations(db, recovery_id)
    if not rec:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Recovery record {recovery_id} not found.",
        )
    return _serialize_recovery(rec)


@app.get("/api/notifications", response_model=List[NotificationOut])
def list_notifications(
    recipient_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Notification)
    if recipient_id:
        query = query.filter(Notification.recipient_id == recipient_id.strip())
    return (
        query.order_by(Notification.created_at.desc(), Notification.id.desc()).all()
    )


@app.get("/api/notifications/unread", response_model=List[NotificationOut])
def list_unread_notifications(
    recipient_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Notification).filter(Notification.is_read.is_(False))
    if recipient_id:
        query = query.filter(Notification.recipient_id == recipient_id.strip())
    return (
        query.order_by(Notification.created_at.desc(), Notification.id.desc()).all()
    )


@app.put("/api/notifications/read-all")
def mark_all_notifications_read(db: Session = Depends(get_db)):
    updated = (
        db.query(Notification)
        .filter(Notification.is_read.is_(False))
        .update({"is_read": True}, synchronize_session=False)
    )
    db.commit()
    return {"updated_count": updated}


@app.put("/api/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(notification_id: int, db: Session = Depends(get_db)):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Notification {notification_id} not found.",
        )
    notif.is_read = True
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


@app.delete("/api/notifications/{notification_id}")
def delete_notification(notification_id: int, db: Session = Depends(get_db)):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Notification {notification_id} not found.",
        )
    db.delete(notif)
    db.commit()
    return {"deleted": True, "id": notification_id}
