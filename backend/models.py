from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from database import Base


def utc_now():
    return datetime.now(timezone.utc)


class LostItem(Base):
    __tablename__ = "lost_items"

    id = Column(Integer, primary_key=True, index=True)
    item_name = Column(String(160), nullable=False)
    category = Column(String(80), nullable=False)
    description = Column(Text, nullable=False)
    brand = Column(String(80), default="Unspecified", nullable=False)
    color = Column(String(80), nullable=False)
    location = Column(String(160), nullable=False)
    date_time = Column(String(64), nullable=False)
    image_path = Column(String(255), nullable=True)
    reporter_name = Column(String(120), default="Campus User", nullable=False)
    reporter_contact = Column(String(160), default="student@campus.edu", nullable=False)
    status = Column(String(40), default="open", nullable=False)
    private_ownership_details = Column(Text, nullable=True)
    ai_analysis_json = Column(Text, nullable=True)
    ai_description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    matches = relationship("PotentialMatch", back_populates="lost_item")


class FoundItem(Base):
    __tablename__ = "found_items"

    id = Column(Integer, primary_key=True, index=True)
    item_name = Column(String(160), nullable=False)
    category = Column(String(80), default="Other", nullable=False)
    description = Column(Text, nullable=False)
    brand = Column(String(80), default="Unspecified", nullable=False)
    color = Column(String(80), default="Unknown", nullable=False)
    location = Column(String(160), nullable=False)
    date_time = Column(String(64), nullable=False)
    image_path = Column(String(255), nullable=True)
    identifying_details = Column(Text, nullable=True)
    reporter_name = Column(String(120), default="Finder Volunteer", nullable=False)
    reporter_contact = Column(String(160), default="finder@campus.edu", nullable=False)
    status = Column(String(40), default="open", nullable=False)
    ai_analysis_json = Column(Text, nullable=True)
    ai_description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    matches = relationship("PotentialMatch", back_populates="found_item")


class PotentialMatch(Base):
    __tablename__ = "potential_matches"
    __table_args__ = (
        UniqueConstraint("lost_item_id", "found_item_id", name="uq_lost_found_pair"),
    )

    id = Column(Integer, primary_key=True, index=True)
    lost_item_id = Column(Integer, ForeignKey("lost_items.id"), nullable=False)
    found_item_id = Column(Integer, ForeignKey("found_items.id"), nullable=False)
    confidence_score = Column(Integer, nullable=False)
    visual_similarity = Column(Integer, default=0, nullable=False)
    description_similarity = Column(Integer, default=0, nullable=False)
    location_compatibility = Column(Integer, default=0, nullable=False)
    timestamp_compatibility = Column(Integer, default=0, nullable=False)
    ai_explanation = Column(Text, nullable=False)
    matching_features_json = Column(Text, nullable=True)
    differences_json = Column(Text, nullable=True)
    verification_status = Column(String(50), default="pending_verification", nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    lost_item = relationship("LostItem", back_populates="matches")
    found_item = relationship("FoundItem", back_populates="matches")
    verifications = relationship("OwnershipVerification", back_populates="match")
    recovery_record = relationship("RecoveryRecord", back_populates="match", uselist=False)


class OwnershipVerification(Base):
    __tablename__ = "ownership_verifications"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("potential_matches.id"), nullable=False, unique=True)
    claimant_id = Column(String(120), default="campus-claimant", nullable=False)
    questions = Column(Text, nullable=False)
    expected_answers_json = Column(Text, nullable=True)
    submitted_answers = Column(Text, nullable=True)
    verification_status = Column(String(40), default="pending", nullable=False)
    verification_score = Column(Integer, default=0, nullable=False)
    attempts_count = Column(Integer, default=0, nullable=False)
    max_attempts = Column(Integer, default=3, nullable=False)
    verification_note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    match = relationship("PotentialMatch", back_populates="verifications")
    recovery_record = relationship("RecoveryRecord", back_populates="verification", uselist=False)


class RecoveryRecord(Base):
    __tablename__ = "recovery_records"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("potential_matches.id"), nullable=False, unique=True)
    verification_id = Column(Integer, ForeignKey("ownership_verifications.id"), nullable=False)
    handover_location = Column(String(200), nullable=True)
    scheduled_time = Column(String(64), nullable=True)
    recovery_status = Column(String(60), default="ownership_verified", nullable=False)
    pickup_code = Column(String(24), nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    match = relationship("PotentialMatch", back_populates="recovery_record")
    verification = relationship("OwnershipVerification", back_populates="recovery_record")


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (
        UniqueConstraint(
            "match_id",
            "event_type",
            "recipient_id",
            name="uq_notification_event_match_recipient",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    recipient_id = Column(String(120), default="campus-user", nullable=False)
    event_type = Column(String(60), nullable=False)
    title = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)
    match_id = Column(Integer, ForeignKey("potential_matches.id"), nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    match = relationship("PotentialMatch")
