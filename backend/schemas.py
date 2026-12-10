from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class VisionAnalysisResult(BaseModel):
    item_name: str = Field(..., description="Concise name of the object")
    category: str = Field(..., description="Broad category such as Electronics, Water Bottles, Bags & Backpacks, Accessories & Wallets, Keys & ID Cards, Books & Stationery, or Other")
    brand: str = Field(..., description="Recognizable brand name, or 'Unknown' if not visible")
    color: str = Field(..., description="Primary and secondary colors of the item")
    features: List[str] = Field(default_factory=list, description="Visible characteristics and distinctive features")
    description: str = Field(..., description="Clear structured description of the item")


class LostItemOut(BaseModel):
    id: int
    item_name: str
    category: str
    description: str
    brand: str
    color: str
    location: str
    date_time: str
    image_path: Optional[str] = None
    reporter_name: str
    reporter_contact: str
    status: str
    ai_analysis: Optional[VisionAnalysisResult] = None
    ai_description: Optional[str] = None
    ai_error: Optional[str] = None
    created_at: datetime


class FoundItemOut(BaseModel):
    id: int
    item_name: str
    category: str
    description: str
    brand: str
    color: str
    location: str
    date_time: str
    image_path: Optional[str] = None
    reporter_name: str
    reporter_contact: str
    status: str
    ai_analysis: Optional[VisionAnalysisResult] = None
    ai_description: Optional[str] = None
    ai_error: Optional[str] = None
    created_at: datetime


class DashboardStatsOut(BaseModel):
    total_lost_items: int
    total_found_items: int
    potential_matches: int
    successfully_recovered: int


class MatchOut(BaseModel):
    id: int
    lost_item_id: int
    found_item_id: int
    lost_item: Optional[LostItemOut] = None
    found_item: Optional[FoundItemOut] = None
    match_score: int
    confidence_score: int
    visual_similarity: int
    description_similarity: int
    location_compatibility: int
    timestamp_compatibility: int = 0
    matching_features: List[str] = Field(default_factory=list)
    differences: List[str] = Field(default_factory=list)
    explanation: str
    ai_explanation: str
    status: str
    verification_status: str
    recovery_stage: str
    meetup_spot: Optional[str] = None
    pickup_code: Optional[str] = None
    verification_questions: List[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class MatchRunResponse(BaseModel):
    new_matches_created: int
    total_matches: int
    matches: List[MatchOut] = Field(default_factory=list)


class VerificationSubmitIn(BaseModel):
    claimant_id: str = Field(default="campus-claimant", min_length=1, max_length=120)
    answers: List[str] = Field(..., min_length=1)


class VerificationGenerateIn(BaseModel):
    claimant_id: str = Field(default="campus-claimant", min_length=1, max_length=120)


class VerificationOut(BaseModel):
    id: int
    match_id: int
    claimant_id: str
    questions: List[str] = Field(default_factory=list)
    submitted_answers: List[str] = Field(default_factory=list)
    verification_status: str
    verification_score: int
    attempts_count: int
    max_attempts: int
    verification_note: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class VerificationStatusOut(BaseModel):
    match_id: int
    verification_status: str
    verification_score: int
    attempts_count: int
    max_attempts: int
    can_initiate_recovery: bool
    verification_note: Optional[str] = None


class RecoveryScheduleIn(BaseModel):
    handover_location: str = Field(..., min_length=3, max_length=200)
    scheduled_time: str = Field(..., min_length=3, max_length=64)


class RecoveryRecordOut(BaseModel):
    id: int
    match_id: int
    verification_id: int
    handover_location: Optional[str] = None
    scheduled_time: Optional[str] = None
    recovery_status: str
    pickup_code: str
    lost_item_name: Optional[str] = None
    found_item_name: Optional[str] = None
    owner_name: Optional[str] = None
    image_path: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class NotificationOut(BaseModel):
    id: int
    recipient_id: str
    event_type: str
    title: str
    message: str
    match_id: int
    is_read: bool
    created_at: datetime
