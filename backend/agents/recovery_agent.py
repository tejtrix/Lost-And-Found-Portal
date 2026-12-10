import secrets
from sqlalchemy.orm import Session

from agents.notification_agent import safe_notify
from models import (
    FoundItem,
    LostItem,
    OwnershipVerification,
    PotentialMatch,
    RecoveryRecord,
)


class RecoveryError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


def _generate_pickup_code() -> str:
    return f"DET-{secrets.token_hex(2).upper()}"


def initiate_recovery(db: Session, match_id: int) -> RecoveryRecord:
    """Create a RecoveryRecord only if ownership verification is approved and not already initiated."""
    match = db.query(PotentialMatch).filter(PotentialMatch.id == match_id).first()
    if not match:
        raise RecoveryError(f"Potential match {match_id} not found.", status_code=404)

    verification = (
        db.query(OwnershipVerification)
        .filter(OwnershipVerification.match_id == match_id)
        .first()
    )
    if not verification or verification.verification_status != "approved":
        raise RecoveryError(
            "Ownership verification is not approved. Recovery cannot be initiated.",
            status_code=403,
        )

    existing = (
        db.query(RecoveryRecord)
        .filter(RecoveryRecord.match_id == match_id)
        .first()
    )
    if existing:
        raise RecoveryError(
            f"Recovery has already been initiated for match {match_id}.",
            status_code=409,
        )

    record = RecoveryRecord(
        match_id=match_id,
        verification_id=verification.id,
        handover_location=None,
        scheduled_time=None,
        recovery_status="ownership_verified",
        pickup_code=_generate_pickup_code(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def schedule_handover(
    db: Session,
    recovery_id: int,
    handover_location: str,
    scheduled_time: str,
) -> RecoveryRecord:
    record = db.query(RecoveryRecord).filter(RecoveryRecord.id == recovery_id).first()
    if not record:
        raise RecoveryError(f"Recovery record {recovery_id} not found.", status_code=404)

    if record.recovery_status == "recovered":
        raise RecoveryError(
            "Item has already been marked as recovered; handover cannot be rescheduled.",
            status_code=400,
        )

    if record.recovery_status not in {"ownership_verified", "handover_scheduled"}:
        raise RecoveryError(
            f"Cannot schedule handover from status '{record.recovery_status}'.",
            status_code=400,
        )

    record.handover_location = handover_location.strip()
    record.scheduled_time = scheduled_time.strip()
    record.recovery_status = "handover_scheduled"
    db.add(record)
    db.commit()
    db.refresh(record)

    safe_notify(
        db,
        event_type="handover_scheduled",
        match_id=record.match_id,
        context={
            "handover_location": record.handover_location,
            "scheduled_time": record.scheduled_time,
            "pickup_code": record.pickup_code,
        },
    )
    return record


def complete_recovery(db: Session, recovery_id: int) -> RecoveryRecord:
    record = db.query(RecoveryRecord).filter(RecoveryRecord.id == recovery_id).first()
    if not record:
        raise RecoveryError(f"Recovery record {recovery_id} not found.", status_code=404)

    if record.recovery_status == "recovered":
        raise RecoveryError(
            "Recovery has already been completed.",
            status_code=400,
        )

    if record.recovery_status != "handover_scheduled":
        raise RecoveryError(
            "Handover location and time must be scheduled before marking an item as recovered.",
            status_code=400,
        )

    record.recovery_status = "recovered"
    db.add(record)

    match = db.query(PotentialMatch).filter(PotentialMatch.id == record.match_id).first()
    if match:
        lost_item = db.query(LostItem).filter(LostItem.id == match.lost_item_id).first()
        found_item = db.query(FoundItem).filter(FoundItem.id == match.found_item_id).first()
        if lost_item:
            lost_item.status = "recovered"
            db.add(lost_item)
        if found_item:
            found_item.status = "recovered"
            db.add(found_item)

    db.commit()
    db.refresh(record)

    safe_notify(
        db,
        event_type="item_recovered",
        match_id=record.match_id,
        context={"pickup_code": record.pickup_code},
    )
    return record
