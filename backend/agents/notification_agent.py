from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from models import Notification, PotentialMatch

VALID_EVENT_TYPES = {
    "potential_match_detected",
    "verification_approved",
    "verification_rejected",
    "verification_manual_review",
    "handover_scheduled",
    "item_recovered",
}


def _build_notification_copy(
    event_type: str,
    lost_name: str,
    found_name: str,
    location: str,
    context: Dict[str, Any],
) -> tuple[str, str]:
    score = context.get("score")
    pickup_code = context.get("pickup_code") or ""
    handover_location = context.get("handover_location") or location
    scheduled_time = context.get("scheduled_time") or "scheduled time"

    if event_type == "potential_match_detected":
        score_label = f"{score}% " if score is not None else ""
        return (
            f"Potential Match Detected ({score}%)" if score is not None else "Potential Match Detected",
            f"AI Detective found a {score_label}match between '{lost_name}' and '{found_name}' near {location}.",
        )
    if event_type == "verification_approved":
        return (
            "Ownership Verification Approved",
            f"Ownership for '{lost_name}' has been verified. You can now initiate and schedule campus handover.",
        )
    if event_type == "verification_rejected":
        score_text = f" (score: {score}%)" if score is not None else ""
        return (
            "Ownership Verification Rejected",
            f"Submitted answers for '{lost_name}' did not match private ownership details{score_text}.",
        )
    if event_type == "verification_manual_review":
        return (
            "Manual Verification Review Required",
            f"Verification responses for '{lost_name}' were partially matching or ambiguous and require manual review.",
        )
    if event_type == "handover_scheduled":
        code_note = f" Pickup code: {pickup_code}." if pickup_code else ""
        return (
            "Handover Scheduled",
            f"Handover for '{lost_name}' is scheduled at {handover_location} ({scheduled_time}).{code_note}",
        )
    if event_type == "item_recovered":
        return (
            "Item Successfully Recovered",
            f"'{lost_name}' has been marked as recovered and returned to its verified owner.",
        )

    return (
        "Lost & Found Update",
        f"Status update for '{lost_name}'.",
    )


def create_notification(
    db: Session,
    event_type: str,
    match_id: int,
    recipient_id: Optional[str] = None,
    context: Optional[Dict[str, Any]] = None,
) -> Optional[Notification]:
    """
    Create and persist a template-based notification in SQLite while preventing duplicates
    for the same (match_id, event_type, recipient_id).
    """
    if event_type not in VALID_EVENT_TYPES:
        return None

    match = db.query(PotentialMatch).filter(PotentialMatch.id == match_id).first()
    if not match:
        return None

    lost_item = match.lost_item
    found_item = match.found_item
    resolved_recipient = (
        (recipient_id or "").strip()
        or (lost_item.reporter_contact if lost_item and lost_item.reporter_contact else "")
        or "campus-user"
    )

    existing = (
        db.query(Notification)
        .filter(
            Notification.match_id == match_id,
            Notification.event_type == event_type,
            Notification.recipient_id == resolved_recipient,
        )
        .first()
    )
    if existing:
        return existing

    lost_name = lost_item.item_name if lost_item else f"Lost Item #{match.lost_item_id}"
    found_name = found_item.item_name if found_item else f"Found Item #{match.found_item_id}"
    location = (
        (found_item.location if found_item else None)
        or (lost_item.location if lost_item else None)
        or "Campus"
    )

    title, message = _build_notification_copy(
        event_type=event_type,
        lost_name=lost_name,
        found_name=found_name,
        location=location,
        context=context or {},
    )

    notification = Notification(
        recipient_id=resolved_recipient,
        event_type=event_type,
        title=title,
        message=message,
        match_id=match_id,
        is_read=False,
    )
    db.add(notification)
    db.commit()
    db.refresh(notification)
    return notification


def safe_notify(
    db: Session,
    event_type: str,
    match_id: int,
    recipient_id: Optional[str] = None,
    context: Optional[Dict[str, Any]] = None,
) -> None:
    """Trigger notifications safely so failures never interrupt primary workflows."""
    try:
        create_notification(
            db=db,
            event_type=event_type,
            match_id=match_id,
            recipient_id=recipient_id,
            context=context,
        )
    except Exception:
        try:
            db.rollback()
        except Exception:
            pass
