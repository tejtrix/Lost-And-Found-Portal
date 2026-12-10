import json
import os
import re
from dataclasses import dataclass
from datetime import datetime
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from agents.notification_agent import safe_notify
from models import FoundItem, LostItem, PotentialMatch

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"

MATCH_THRESHOLD = 45

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "have",
    "in", "is", "it", "its", "left", "my", "near", "of", "on", "or", "some", "the",
    "this", "to", "was", "were", "with", "found", "lost", "item", "campus", "report",
}

SYNONYM_MAP = {
    "headset": "headphones",
    "headphone": "headphones",
    "earphone": "earbuds",
    "earphones": "earbuds",
    "airpod": "airpods",
    "earbud": "airpods",
    "flask": "bottle",
    "tumbler": "bottle",
    "thermos": "bottle",
    "hydroflask": "bottle",
    "rucksack": "backpack",
    "bag": "backpack",
    "knapsack": "backpack",
    "billfold": "wallet",
    "purse": "wallet",
    "cardholder": "wallet",
    "cellphone": "phone",
    "smartphone": "phone",
    "iphone": "phone",
    "notebook": "laptop",
    "macbook": "laptop",
    "grey": "gray",
    "cobalt": "blue",
    "navy": "blue",
    "cyan": "blue",
    "crimson": "red",
    "maroon": "red",
    "scarlet": "red",
    "charcoal": "black",
    "matte": "",
    "dark": "",
    "light": "",
}

COLOR_BASES = {
    "black", "white", "blue", "red", "green", "yellow", "purple", "violet",
    "pink", "orange", "brown", "tan", "gray", "silver", "gold", "beige", "teal",
}

GENERIC_VALUES = {"", "unknown", "unspecified", "none", "n/a", "not specified", "other", "found turn-in", "detected via vision", "image captured"}


class GeminiMatchQualitative(BaseModel):
    matching_features: List[str] = Field(
        default_factory=list,
        description="Concrete matching characteristics between the lost and found reports",
    )
    differences: List[str] = Field(
        default_factory=list,
        description="Notable discrepancies or missing details between the two reports",
    )
    explanation: str = Field(
        ...,
        description="Concise 1-2 sentence objective explanation of why these reports may or may not match",
    )


@dataclass
class DeterministicScores:
    match_score: int
    visual_similarity: int
    description_similarity: int
    brand_category_similarity: int
    color_similarity: int
    location_compatibility: int
    timestamp_compatibility: int
    matching_features: List[str]
    differences: List[str]


def _normalize_text(text: Optional[str]) -> str:
    return (text or "").strip().lower()


def _tokenize(text: Optional[str]) -> Set[str]:
    if not text:
        return set()
    raw_tokens = re.findall(r"[a-z0-9]+", text.lower())
    tokens: Set[str] = set()
    for tok in raw_tokens:
        if tok in STOPWORDS or len(tok) <= 1:
            continue
        mapped = SYNONYM_MAP.get(tok, tok)
        if mapped and mapped not in STOPWORDS:
            tokens.add(mapped)
    return tokens


def _parse_ai_json(raw_json: Optional[str]) -> Dict[str, Any]:
    if not raw_json:
        return {}
    try:
        data = json.loads(raw_json)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _text_similarity(text_a: str, text_b: str) -> float:
    tokens_a = _tokenize(text_a)
    tokens_b = _tokenize(text_b)
    if not tokens_a or not tokens_b:
        return 0.0
    intersection = tokens_a & tokens_b
    union = tokens_a | tokens_b
    jaccard = len(intersection) / len(union) if union else 0.0
    overlap_min = len(intersection) / min(len(tokens_a), len(tokens_b))
    seq_ratio = SequenceMatcher(
        None, " ".join(sorted(tokens_a)), " ".join(sorted(tokens_b))
    ).ratio()
    return min(1.0, 0.50 * overlap_min + 0.30 * jaccard + 0.20 * seq_ratio)


def _extract_color_tokens(color_text: Optional[str]) -> Set[str]:
    tokens = _tokenize(color_text)
    bases = {t for t in tokens if t in COLOR_BASES}
    return bases if bases else tokens


def _parse_datetime(dt_str: Optional[str]) -> Optional[datetime]:
    if not dt_str:
        return None
    cleaned = dt_str.strip().replace("Z", "+00:00")
    for fmt in (None, "%Y-%m-%d %H:%M", "%Y-%m-%dT%H:%M", "%Y-%m-%d"):
        try:
            if fmt is None:
                dt = datetime.fromisoformat(cleaned)
            else:
                dt = datetime.strptime(cleaned, fmt)
            return dt.replace(tzinfo=None)
        except ValueError:
            continue
    return None


def _score_visual(
    lost: LostItem,
    found: FoundItem,
    lost_ai: Dict[str, Any],
    found_ai: Dict[str, Any],
) -> Tuple[float, bool]:
    lost_visual_parts: List[str] = []
    if lost_ai:
        lost_visual_parts.extend(lost_ai.get("features") or [])
        lost_visual_parts.append(lost_ai.get("description") or "")
        lost_visual_parts.append(lost_ai.get("item_name") or "")
    lost_visual_text = " ".join(p for p in lost_visual_parts if p).strip()

    found_visual_parts: List[str] = []
    if found_ai:
        found_visual_parts.extend(found_ai.get("features") or [])
        found_visual_parts.append(found_ai.get("description") or "")
        found_visual_parts.append(found_ai.get("item_name") or "")
    found_visual_text = " ".join(p for p in found_visual_parts if p).strip()

    # If both have AI image analysis, compare directly.
    if lost_visual_text and found_visual_text:
        return _text_similarity(lost_visual_text, found_visual_text), True

    # If only one side has AI image analysis, compare its visual cues against the other item's name + description.
    if found_visual_text and (lost.item_name or lost.description):
        lost_fallback = f"{lost.item_name} {lost.description}".strip()
        if lost_fallback:
            return _text_similarity(lost_fallback, found_visual_text), True

    if lost_visual_text and (found.item_name or found.description):
        found_fallback = f"{found.item_name} {found.description}".strip()
        if found_fallback:
            return _text_similarity(lost_visual_text, found_fallback), True

    return 0.0, False


def _score_description(lost: LostItem, found: FoundItem) -> Tuple[float, bool]:
    lost_desc = f"{lost.item_name or ''} {lost.description or ''}".strip()
    found_desc = f"{found.item_name or ''} {found.description or ''}".strip()

    if len(_tokenize(lost_desc)) == 0 or len(_tokenize(found_desc)) == 0:
        return 0.0, False

    return _text_similarity(lost_desc, found_desc), True


def _score_brand_and_category(
    lost: LostItem,
    found: FoundItem,
    lost_ai: Dict[str, Any],
    found_ai: Dict[str, Any],
) -> Tuple[float, float, Optional[bool], Optional[bool]]:
    """
    Returns (weighted_score, available_weight, category_matched, brand_matched).
    Max weight = 0.20 (0.10 category + 0.10 brand).
    """
    lost_cat = _normalize_text(lost.category or lost_ai.get("category"))
    found_cat = _normalize_text(found_ai.get("category") or found.category)

    lost_brand = _normalize_text(lost.brand if _normalize_text(lost.brand) not in GENERIC_VALUES else lost_ai.get("brand"))
    found_brand = _normalize_text(found_ai.get("brand") or found.brand)

    total_score = 0.0
    total_weight = 0.0
    category_matched: Optional[bool] = None
    brand_matched: Optional[bool] = None

    if lost_cat not in GENERIC_VALUES and found_cat not in GENERIC_VALUES:
        total_weight += 0.10
        if lost_cat == found_cat:
            total_score += 0.10 * 1.0
            category_matched = True
        elif _tokenize(lost_cat) & _tokenize(found_cat):
            total_score += 0.10 * 0.7
            category_matched = True
        else:
            category_matched = False

    if lost_brand not in GENERIC_VALUES and found_brand not in GENERIC_VALUES:
        total_weight += 0.10
        if lost_brand == found_brand:
            total_score += 0.10 * 1.0
            brand_matched = True
        elif lost_brand in found_brand or found_brand in lost_brand:
            total_score += 0.10 * 0.75
            brand_matched = True
        else:
            brand_matched = False

    return total_score, total_weight, category_matched, brand_matched


def _score_color(
    lost: LostItem,
    found: FoundItem,
    lost_ai: Dict[str, Any],
    found_ai: Dict[str, Any],
) -> Tuple[float, bool]:
    lost_color_raw = lost.color if _normalize_text(lost.color) not in GENERIC_VALUES else lost_ai.get("color")
    found_color_raw = found_ai.get("color") if _normalize_text(found.color) in GENERIC_VALUES else found.color
    if _normalize_text(found_color_raw) in GENERIC_VALUES:
        found_color_raw = found_ai.get("color")

    if _normalize_text(lost_color_raw) in GENERIC_VALUES or _normalize_text(found_color_raw) in GENERIC_VALUES:
        return 0.0, False

    lost_tokens = _extract_color_tokens(lost_color_raw)
    found_tokens = _extract_color_tokens(found_color_raw)
    if not lost_tokens or not found_tokens:
        return 0.0, False

    if lost_tokens & found_tokens:
        return 1.0, True
    return 0.0, True


def _score_location(lost: LostItem, found: FoundItem) -> Tuple[float, bool]:
    loc_a = _normalize_text(lost.location)
    loc_b = _normalize_text(found.location)
    if not loc_a or not loc_b:
        return 0.0, False
    if loc_a == loc_b:
        return 1.0, True

    zone_a = loc_a.split(" - ")[0].strip()
    zone_b = loc_b.split(" - ")[0].strip()
    if zone_a == zone_b:
        return 0.8, True

    tokens_a = _tokenize(loc_a)
    tokens_b = _tokenize(loc_b)
    if tokens_a & tokens_b:
        return 0.65, True

    return 0.0, True


def _score_timestamp(lost: LostItem, found: FoundItem) -> Tuple[float, bool]:
    dt_lost = _parse_datetime(lost.date_time)
    dt_found = _parse_datetime(found.date_time)
    if not dt_lost or not dt_found:
        return 0.0, False

    diff_hours = (dt_found - dt_lost).total_seconds() / 3600.0
    if diff_hours >= -2.0:
        abs_hours = abs(diff_hours)
        if abs_hours <= 2.0:
            return 1.0, True
        if abs_hours <= 12.0:
            return 0.85, True
        if abs_hours <= 48.0:
            return 0.65, True
        if abs_hours <= 168.0:
            return 0.40, True
        return 0.15, True

    # Found significantly before it was reported lost
    if diff_hours >= -24.0:
        return 0.20, True
    return 0.0, True


def compute_deterministic_scores(lost: LostItem, found: FoundItem) -> DeterministicScores:
    lost_ai = _parse_ai_json(lost.ai_analysis_json)
    found_ai = _parse_ai_json(found.ai_analysis_json)

    visual_score, visual_avail = _score_visual(lost, found, lost_ai, found_ai)
    desc_score, desc_avail = _score_description(lost, found)
    bc_weighted, bc_weight, cat_matched, brand_matched = _score_brand_and_category(
        lost, found, lost_ai, found_ai
    )
    color_score, color_avail = _score_color(lost, found, lost_ai, found_ai)
    loc_score, loc_avail = _score_location(lost, found)
    time_score, time_avail = _score_timestamp(lost, found)

    weighted_sum = bc_weighted
    available_weight = bc_weight

    if visual_avail:
        weighted_sum += 0.25 * visual_score
        available_weight += 0.25
    if desc_avail:
        weighted_sum += 0.25 * desc_score
        available_weight += 0.25
    if color_avail:
        weighted_sum += 0.10 * color_score
        available_weight += 0.10
    if loc_avail:
        weighted_sum += 0.10 * loc_score
        available_weight += 0.10
    if time_avail:
        weighted_sum += 0.10 * time_score
        available_weight += 0.10

    raw_ratio = (weighted_sum / available_weight) if available_weight > 0 else 0.0

    # Guardrail: prevent unrelated categories from crossing the match threshold on coincidence alone
    if cat_matched is False and visual_score < 0.25 and desc_score < 0.25:
        raw_ratio = min(raw_ratio, 0.22)

    # Guardrail: if both visual and description evidence are missing, cap confidence below 80%
    if not visual_avail and not desc_avail:
        raw_ratio = min(raw_ratio, 0.78)

    final_score = max(0, min(100, round(raw_ratio * 100)))

    # Deterministic matching characteristics and differences (used directly or as Gemini fallback)
    features: List[str] = []
    differences: List[str] = []

    if cat_matched is True:
        features.append(f"Same item category ({lost.category})")
    elif cat_matched is False:
        differences.append(
            f"Category mismatch: lost '{lost.category}' vs found '{found_ai.get('category') or found.category}'"
        )

    if brand_matched is True:
        features.append(f"Brand match ({lost.brand})")
    elif brand_matched is False:
        differences.append(
            f"Brand difference: lost '{lost.brand}' vs found '{found_ai.get('brand') or found.brand}'"
        )

    if color_avail:
        if color_score >= 0.8:
            features.append(f"Matching colour ({lost.color})")
        else:
            differences.append(
                f"Colour difference: lost '{lost.color}' vs found '{found_ai.get('color') or found.color}'"
            )

    if loc_avail:
        if loc_score >= 0.8:
            features.append(f"Location compatible ({found.location})")
        elif loc_score >= 0.5:
            features.append("Same campus area")
        else:
            differences.append(
                f"Different campus locations: lost at '{lost.location}' vs found at '{found.location}'"
            )

    if time_avail and time_score >= 0.65:
        features.append("Compatible timeline between loss and recovery")
    elif time_avail and time_score <= 0.2:
        differences.append("Significant gap or mismatch in reported timestamps")

    if visual_avail and visual_score >= 0.35:
        features.append("Shared visual characteristics")
    elif not visual_avail:
        differences.append("Limited visual evidence (missing item image)")

    if desc_avail and desc_score >= 0.35:
        features.append("Semantically similar descriptions")
    elif not desc_avail:
        differences.append("Incomplete item description provided")

    return DeterministicScores(
        match_score=final_score,
        visual_similarity=round(visual_score * 100),
        description_similarity=round(desc_score * 100),
        brand_category_similarity=round((bc_weighted / bc_weight) * 100) if bc_weight > 0 else 0,
        color_similarity=round(color_score * 100),
        location_compatibility=round(loc_score * 100),
        timestamp_compatibility=round(time_score * 100),
        matching_features=features,
        differences=differences,
    )


def _analyze_pair_with_gemini(
    lost: LostItem,
    found: FoundItem,
    scores: DeterministicScores,
) -> Optional[GeminiMatchQualitative]:
    load_dotenv(dotenv_path=ENV_PATH, override=True)
    api_key = os.getenv("GOOGLE_API_KEY", "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        return None

    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    lost_ai = _parse_ai_json(lost.ai_analysis_json)
    found_ai = _parse_ai_json(found.ai_analysis_json)

    prompt = (
        "You are the Matching Agent for a campus Lost & Found Detective platform.\n"
        "Compare the Lost Item Report and Found Item Report below.\n"
        "Focus ONLY on qualitative semantic similarities, visual characteristics, and differences.\n"
        "DO NOT invent or output numeric match percentages. Be concise and factual.\n\n"
        f"LOST ITEM:\n"
        f"- Name: {lost.item_name}\n"
        f"- Category: {lost.category}\n"
        f"- Brand: {lost.brand}\n"
        f"- Colour: {lost.color}\n"
        f"- Location: {lost.location}\n"
        f"- Timestamp: {lost.date_time}\n"
        f"- User Description: {lost.description}\n"
        f"- AI Vision Summary: {lost.ai_description or 'None'}\n"
        f"- AI Vision Features: {lost_ai.get('features') or []}\n\n"
        f"FOUND ITEM:\n"
        f"- Name: {found.item_name}\n"
        f"- Category: {found_ai.get('category') or found.category}\n"
        f"- Brand: {found_ai.get('brand') or found.brand}\n"
        f"- Colour: {found_ai.get('color') or found.color}\n"
        f"- Location: {found.location}\n"
        f"- Timestamp: {found.date_time}\n"
        f"- Finder Description: {found.description}\n"
        f"- AI Vision Summary: {found.ai_description or 'None'}\n"
        f"- AI Vision Features: {found_ai.get('features') or []}\n\n"
        f"Deterministic Signal Summary: score={scores.match_score}%, "
        f"matching_signals={scores.matching_features}, differences={scores.differences}.\n"
        "Return JSON with matching_features (list of short phrases), differences (list of short discrepancies or empty list), "
        "and explanation (1-2 factual sentences)."
    )

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=GeminiMatchQualitative,
                temperature=0.2,
            ),
        )
        raw_text = (getattr(response, "text", None) or "").strip()
        if not raw_text:
            return None
        return GeminiMatchQualitative.model_validate(json.loads(raw_text))
    except Exception:
        return None


def _build_fallback_explanation(lost: LostItem, found: FoundItem, scores: DeterministicScores) -> str:
    if scores.matching_features:
        joined = ", ".join(scores.matching_features[:3]).lower()
        base = f"Lost '{lost.item_name}' and found '{found.item_name}' align on {joined}."
    else:
        base = f"Lost '{lost.item_name}' and found '{found.item_name}' show partial overlap."
    if scores.differences:
        base += f" Note: {scores.differences[0]}."
    return base


def evaluate_pair(
    lost: LostItem,
    found: FoundItem,
    use_gemini: bool = True,
) -> Dict[str, Any]:
    """Compute deterministic match score and enrich qualitative insight via Gemini."""
    scores = compute_deterministic_scores(lost, found)
    qualitative = _analyze_pair_with_gemini(lost, found, scores) if (use_gemini and scores.match_score >= MATCH_THRESHOLD) else None

    matching_features = (
        qualitative.matching_features
        if qualitative and qualitative.matching_features
        else scores.matching_features
    )
    differences = (
        qualitative.differences
        if qualitative is not None
        else scores.differences
    )
    explanation = (
        qualitative.explanation
        if qualitative and qualitative.explanation
        else _build_fallback_explanation(lost, found, scores)
    )

    return {
        "lost_item_id": lost.id,
        "found_item_id": found.id,
        "match_score": scores.match_score,
        "visual_similarity": scores.visual_similarity,
        "description_similarity": scores.description_similarity,
        "location_compatibility": scores.location_compatibility,
        "timestamp_compatibility": scores.timestamp_compatibility,
        "matching_features": matching_features,
        "differences": differences,
        "explanation": explanation,
        "status": "pending_verification",
    }


def _upsert_match(
    db: Session,
    lost: LostItem,
    found: FoundItem,
    evaluation: Dict[str, Any],
    existing: Optional[PotentialMatch] = None,
) -> PotentialMatch:
    if existing:
        existing.confidence_score = evaluation["match_score"]
        existing.visual_similarity = evaluation["visual_similarity"]
        existing.description_similarity = evaluation["description_similarity"]
        existing.location_compatibility = evaluation["location_compatibility"]
        existing.timestamp_compatibility = evaluation["timestamp_compatibility"]
        existing.ai_explanation = evaluation["explanation"]
        existing.matching_features_json = json.dumps(evaluation["matching_features"])
        existing.differences_json = json.dumps(evaluation["differences"])
        db.add(existing)
        db.commit()
        db.refresh(existing)
        return existing

    match = PotentialMatch(
        lost_item_id=lost.id,
        found_item_id=found.id,
        confidence_score=evaluation["match_score"],
        visual_similarity=evaluation["visual_similarity"],
        description_similarity=evaluation["description_similarity"],
        location_compatibility=evaluation["location_compatibility"],
        timestamp_compatibility=evaluation["timestamp_compatibility"],
        ai_explanation=evaluation["explanation"],
        matching_features_json=json.dumps(evaluation["matching_features"]),
        differences_json=json.dumps(evaluation["differences"]),
        verification_status="pending_verification",
    )
    db.add(match)
    db.commit()
    db.refresh(match)

    safe_notify(
        db,
        event_type="potential_match_detected",
        match_id=match.id,
        recipient_id=lost.reporter_contact or "campus-user",
        context={"score": evaluation["match_score"]},
    )
    return match


def run_matching_for_lost_item(db: Session, lost_item: LostItem) -> List[PotentialMatch]:
    """Compare one lost item against all open found items, saving new matches without duplicates."""
    found_items = db.query(FoundItem).filter(FoundItem.status != "recovered").all()
    existing_found_ids = {
        row[0]
        for row in db.query(PotentialMatch.found_item_id)
        .filter(PotentialMatch.lost_item_id == lost_item.id)
        .all()
    }

    created: List[PotentialMatch] = []
    for found in found_items:
        if found.id in existing_found_ids:
            continue
        evaluation = evaluate_pair(lost_item, found)
        if evaluation["match_score"] >= MATCH_THRESHOLD:
            created.append(_upsert_match(db, lost_item, found, evaluation))
    return created


def run_matching_for_found_item(db: Session, found_item: FoundItem) -> List[PotentialMatch]:
    """Compare one found item against all open lost items, saving new matches without duplicates."""
    lost_items = db.query(LostItem).filter(LostItem.status != "recovered").all()
    existing_lost_ids = {
        row[0]
        for row in db.query(PotentialMatch.lost_item_id)
        .filter(PotentialMatch.found_item_id == found_item.id)
        .all()
    }

    created: List[PotentialMatch] = []
    for lost in lost_items:
        if lost.id in existing_lost_ids:
            continue
        evaluation = evaluate_pair(lost, found_item)
        if evaluation["match_score"] >= MATCH_THRESHOLD:
            created.append(_upsert_match(db, lost, found_item, evaluation))
    return created


def run_full_matching_engine(db: Session) -> List[PotentialMatch]:
    """Evaluate all open lost & found pairs and store any new matches above threshold."""
    lost_items = db.query(LostItem).filter(LostItem.status != "recovered").all()
    found_items = db.query(FoundItem).filter(FoundItem.status != "recovered").all()
    existing_pairs = {
        (row[0], row[1])
        for row in db.query(PotentialMatch.lost_item_id, PotentialMatch.found_item_id).all()
    }

    created: List[PotentialMatch] = []
    for lost in lost_items:
        for found in found_items:
            if (lost.id, found.id) in existing_pairs:
                continue
            evaluation = evaluate_pair(lost, found)
            if evaluation["match_score"] >= MATCH_THRESHOLD:
                created.append(_upsert_match(db, lost, found, evaluation))
                existing_pairs.add((lost.id, found.id))
    return created


def refresh_existing_match(db: Session, match: PotentialMatch) -> PotentialMatch:
    """Re-evaluate an existing PotentialMatch in place without altering verified/rejected state."""
    lost = db.query(LostItem).filter(LostItem.id == match.lost_item_id).first()
    found = db.query(FoundItem).filter(FoundItem.id == match.found_item_id).first()
    if not lost or not found:
        return match

    evaluation = evaluate_pair(lost, found)
    return _upsert_match(db, lost, found, evaluation, existing=match)
