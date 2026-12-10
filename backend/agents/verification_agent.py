import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from agents.notification_agent import safe_notify
from models import FoundItem, LostItem, OwnershipVerification, PotentialMatch

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"

VAGUE_PHRASES = {
    "idk", "i dont know", "i don't know", "dont know", "don't know", "not sure",
    "maybe", "perhaps", "something", "anything", "nothing", "yes", "no", "yep",
    "nope", "mine", "its mine", "it's mine", "it is mine", "unknown", "na", "n/a",
    "none", "forgot", "i forgot", "cant remember", "can't remember", "probably",
}

GENERIC_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "have",
    "i", "in", "is", "it", "its", "my", "near", "of", "on", "or", "the", "this",
    "to", "was", "were", "with", "there", "inside", "about", "around",
}


class VerificationError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


class GeneratedQuestionItem(BaseModel):
    question: str = Field(..., description="Ownership challenge question that does NOT reveal the expected answer")
    expected_keywords: List[str] = Field(
        default_factory=list,
        description="Objective keywords or short phrases expected in a truthful owner's answer",
    )


class GeneratedQuestionsPayload(BaseModel):
    items: List[GeneratedQuestionItem] = Field(..., min_length=3, max_length=3)


class GeminiAmbiguityCheck(BaseModel):
    assessment: str = Field(..., description="One of: clear_match, ambiguous, mismatch")
    reason: str = Field(..., description="Short factual note on answer specificity")


def _normalize_tokens(text: Optional[str]) -> Set[str]:
    if not text:
        return set()
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return {t for t in tokens if t not in GENERIC_STOPWORDS and len(t) > 1}


def _extract_alnum_codes(text: Optional[str]) -> Set[str]:
    if not text:
        return set()
    return {
        tok.lower()
        for tok in re.findall(r"[A-Za-z0-9-]{3,}", text)
        if any(c.isdigit() for c in tok)
    }


def _is_vague_answer(answer: str) -> bool:
    cleaned = re.sub(r"[^\w\s']", "", answer.strip().lower())
    if not cleaned or cleaned in VAGUE_PHRASES:
        return True
    meaningful = _normalize_tokens(cleaned)
    return len(meaningful) == 0


def _build_deterministic_questions(
    lost: LostItem,
    found: FoundItem,
) -> Tuple[List[str], List[List[str]]]:
    """Generate 3 non-leaking questions and internal expected keyword sets."""
    questions: List[str] = []
    expected_sets: List[List[str]] = []

    # Q1: Private ownership details from reporter OR hidden identifying details from finder
    private_text = (lost.private_ownership_details or "").strip()
    finder_secret = (found.identifying_details or "").strip()
    secret_source = " ".join(part for part in [private_text, finder_secret] if part).strip()

    if secret_source:
        questions.append(
            "What specific private mark, hidden detail, serial number, or item inside/on this belonging can you describe to prove ownership?"
        )
        secret_tokens = sorted(_normalize_tokens(secret_source) | _extract_alnum_codes(secret_source))
        expected_sets.append(secret_tokens or [secret_source.lower()])
    else:
        questions.append(
            "Describe a specific distinguishing mark, sticker, damage, or accessory on the item that is not obvious from a quick glance."
        )
        fallback_tokens = sorted(
            _normalize_tokens(f"{lost.description} {found.description}")
        )[:8]
        expected_sets.append(fallback_tokens)

    # Q2: Brand / specific model / color nuance
    brand_val = (lost.brand or "").strip()
    if brand_val and brand_val.lower() not in {"unspecified", "unknown"}:
        questions.append(
            f"What is the exact brand or model name of the {lost.category.lower()} you are claiming?"
        )
        expected_sets.append(sorted(_normalize_tokens(f"{brand_val} {lost.item_name}")))
    else:
        questions.append(
            "What is the exact colour combination and material or finish of the item?"
        )
        expected_sets.append(sorted(_normalize_tokens(f"{lost.color} {found.color}")))

    # Q3: Location / timeframe
    questions.append(
        "Which campus building or area did you last have this item in, and roughly what time of day was it lost?"
    )
    loc_tokens = sorted(_normalize_tokens(f"{lost.location} {found.location}"))
    expected_sets.append(loc_tokens)

    return questions[:3], expected_sets[:3]


def _generate_questions_with_gemini(
    lost: LostItem,
    found: FoundItem,
) -> Optional[Tuple[List[str], List[List[str]]]]:
    load_dotenv(dotenv_path=ENV_PATH, override=True)
    api_key = os.getenv("GOOGLE_API_KEY", "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        return None

    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    prompt = (
        "You are the Ownership Verification Agent for a campus Lost & Found system.\n"
        "Generate EXACTLY 3 ownership verification questions for a claimant trying to claim this matched item.\n"
        "CRITICAL SECURITY RULES:\n"
        "- NEVER reveal or hint at the expected answer inside the question text.\n"
        "- Prioritize testing PRIVATE details supplied by the reporter/finder (serial digits, stickers, contents, scratches, marks).\n"
        "- For each question, provide concise expected_keywords (lowercase words/codes that a truthful owner should mention).\n\n"
        f"Lost Report:\n"
        f"- Item: {lost.item_name} ({lost.category}, Brand: {lost.brand}, Color: {lost.color})\n"
        f"- Public Description: {lost.description}\n"
        f"- Private Ownership Info (SECRET - DO NOT LEAK IN QUESTION): {lost.private_ownership_details or 'None'}\n"
        f"- Location & Time: {lost.location} at {lost.date_time}\n\n"
        f"Found Report:\n"
        f"- Description: {found.description}\n"
        f"- Finder Hidden Identifying Details (SECRET - DO NOT LEAK IN QUESTION): {found.identifying_details or 'None'}\n"
        f"- Location & Time: {found.location} at {found.date_time}\n"
    )

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=GeneratedQuestionsPayload,
                temperature=0.2,
            ),
        )
        raw_text = (getattr(response, "text", None) or "").strip()
        if not raw_text:
            return None
        parsed = GeneratedQuestionsPayload.model_validate(json.loads(raw_text))

        # Safety check: reject Gemini output if it accidentally leaked a private secret token in the question
        secret_tokens = _normalize_tokens(
            f"{lost.private_ownership_details or ''} {found.identifying_details or ''}"
        )
        questions: List[str] = []
        expected_sets: List[List[str]] = []
        for item in parsed.items:
            q_lower = item.question.lower()
            for sec in secret_tokens:
                if len(sec) >= 5 and sec in q_lower:
                    return None
            questions.append(item.question.strip())
            kw_tokens = sorted(
                _normalize_tokens(" ".join(item.expected_keywords))
                | _extract_alnum_codes(" ".join(item.expected_keywords))
            )
            expected_sets.append(kw_tokens or [k.lower() for k in item.expected_keywords if k.strip()])

        if len(questions) != 3 or any(not q for q in questions):
            return None
        return questions, expected_sets
    except Exception:
        return None


def get_or_generate_verification(
    db: Session,
    match_id: int,
    claimant_id: str = "campus-claimant",
    force_regenerate: bool = False,
) -> OwnershipVerification:
    match = db.query(PotentialMatch).filter(PotentialMatch.id == match_id).first()
    if not match:
        raise VerificationError(f"Potential match {match_id} not found.", status_code=404)

    existing = (
        db.query(OwnershipVerification)
        .filter(OwnershipVerification.match_id == match_id)
        .first()
    )
    if existing and not force_regenerate:
        return existing

    if existing and existing.verification_status == "approved":
        raise VerificationError(
            "Ownership is already approved; questions cannot be regenerated.",
            status_code=400,
        )

    lost = db.query(LostItem).filter(LostItem.id == match.lost_item_id).first()
    found = db.query(FoundItem).filter(FoundItem.id == match.found_item_id).first()
    if not lost or not found:
        raise VerificationError("Associated lost or found item record is missing.", status_code=404)

    generated = _generate_questions_with_gemini(lost, found)
    if not generated:
        generated = _build_deterministic_questions(lost, found)

    questions, expected_sets = generated

    if existing:
        existing.claimant_id = claimant_id
        existing.questions = json.dumps(questions)
        existing.expected_answers_json = json.dumps(expected_sets)
        existing.submitted_answers = None
        existing.verification_status = "pending"
        existing.verification_score = 0
        existing.verification_note = None
        db.add(existing)
        db.commit()
        db.refresh(existing)
        return existing

    record = OwnershipVerification(
        match_id=match_id,
        claimant_id=claimant_id,
        questions=json.dumps(questions),
        expected_answers_json=json.dumps(expected_sets),
        submitted_answers=None,
        verification_status="pending",
        verification_score=0,
        attempts_count=0,
        max_attempts=3,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def _score_single_answer(answer: str, expected_keywords: List[str]) -> Tuple[float, bool]:
    """Return (score_0_to_1, is_vague)."""
    if _is_vague_answer(answer):
        return 0.0, True

    ans_lower = answer.strip().lower()
    ans_tokens = _normalize_tokens(ans_lower)
    ans_codes = _extract_alnum_codes(ans_lower)

    exp_tokens = {k.lower() for k in expected_keywords if k}
    if not exp_tokens:
        # No ground truth tokens exist for this question; non-vague answer gets neutral 0.5 (requires manual review)
        return 0.5, False

    exp_codes = {k for k in exp_tokens if any(c.isdigit() for c in k)}
    if exp_codes:
        if exp_codes & ans_codes or any(code in ans_lower for code in exp_codes):
            return 1.0, False
        # Wrong code provided
        if ans_codes:
            return 0.0, False
        # Expected a specific code/number but claimant omitted it completely
        overlap_no_code = ans_tokens & exp_tokens
        return (0.35 if overlap_no_code else 0.0), False

    overlap = ans_tokens & exp_tokens
    if not overlap:
        # Check substring matches for compound words
        substr_hits = sum(1 for kw in exp_tokens if len(kw) >= 4 and kw in ans_lower)
        if substr_hits == 0:
            return 0.0, False
        ratio = substr_hits / max(1, min(3, len(exp_tokens)))
        return min(1.0, ratio), False

    # Coverage relative to expected clues (up to 3 key tokens needed for full marks)
    denom = min(len(exp_tokens), 3)
    ratio = len(overlap) / max(1, denom)
    return min(1.0, ratio), False


def _gemini_ambiguity_check(
    questions: List[str],
    answers: List[str],
    lost: LostItem,
    found: FoundItem,
) -> Optional[GeminiAmbiguityCheck]:
    load_dotenv(dotenv_path=ENV_PATH, override=True)
    api_key = os.getenv("GOOGLE_API_KEY", "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        return None

    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    qa_pairs = "\n".join(
        f"Q{i+1}: {q}\nClaimant Answer: {a}"
        for i, (q, a) in enumerate(zip(questions, answers))
    )
    prompt = (
        "You are assisting with Lost & Found ownership verification.\n"
        "Compare the claimant's answers against the ground-truth item details.\n"
        "Classify assessment as:\n"
        "- 'clear_match': answers specifically and accurately confirm the private & key item details.\n"
        "- 'ambiguous': answers are partially right, overly generic, or leave reasonable doubt.\n"
        "- 'mismatch': answers contradict key details or appear guessed.\n\n"
        f"Ground Truth:\n"
        f"- Item: {lost.item_name} ({lost.brand}, {lost.color})\n"
        f"- Lost Description: {lost.description}\n"
        f"- Private Ownership Info: {lost.private_ownership_details or 'None'}\n"
        f"- Finder Identifying Details: {found.identifying_details or 'None'}\n"
        f"- Locations: lost={lost.location}, found={found.location}\n\n"
        f"Claimant Q&A:\n{qa_pairs}"
    )

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=GeminiAmbiguityCheck,
                temperature=0.1,
            ),
        )
        raw_text = (getattr(response, "text", None) or "").strip()
        if not raw_text:
            return None
        return GeminiAmbiguityCheck.model_validate(json.loads(raw_text))
    except Exception:
        return None


def submit_verification_answers(
    db: Session,
    match_id: int,
    answers: List[str],
    claimant_id: str = "campus-claimant",
) -> OwnershipVerification:
    match = db.query(PotentialMatch).filter(PotentialMatch.id == match_id).first()
    if not match:
        raise VerificationError(f"Potential match {match_id} not found.", status_code=404)

    verification = (
        db.query(OwnershipVerification)
        .filter(OwnershipVerification.match_id == match_id)
        .first()
    )
    if not verification:
        verification = get_or_generate_verification(db, match_id, claimant_id=claimant_id)

    if verification.verification_status == "approved":
        raise VerificationError(
            "Ownership has already been approved for this match.",
            status_code=400,
        )

    if verification.attempts_count >= verification.max_attempts:
        verification.verification_status = "rejected"
        verification.verification_note = (
            f"Maximum verification attempts ({verification.max_attempts}) reached. Further attempts blocked."
        )
        match.verification_status = "rejected"
        db.add(verification)
        db.add(match)
        db.commit()
        raise VerificationError(
            f"Maximum verification attempts ({verification.max_attempts}) reached. Guessing limit exceeded.",
            status_code=429,
        )

    questions = json.loads(verification.questions)
    expected_sets = json.loads(verification.expected_answers_json or "[]")

    if len(answers) != len(questions):
        raise VerificationError(
            f"Expected {len(questions)} answers, received {len(answers)}.",
            status_code=400,
        )

    lost = db.query(LostItem).filter(LostItem.id == match.lost_item_id).first()
    found = db.query(FoundItem).filter(FoundItem.id == match.found_item_id).first()
    if not lost or not found:
        raise VerificationError("Associated lost or found item record missing.", status_code=404)

    cleaned_answers = [ans.strip() for ans in answers]
    per_scores: List[float] = []
    vague_count = 0

    for idx, ans in enumerate(cleaned_answers):
        expected = expected_sets[idx] if idx < len(expected_sets) else []
        score, is_vague = _score_single_answer(ans, expected)
        per_scores.append(score)
        if is_vague:
            vague_count += 1

    matched_count = sum(1 for s in per_scores if s >= 0.50)
    partial_count = sum(1 for s in per_scores if 0.20 <= s < 0.50)
    verification_score = max(0, min(100, round(100 * sum(per_scores) / len(questions))))

    has_private_truth = bool(
        (lost.private_ownership_details or "").strip()
        or (found.identifying_details or "").strip()
    )

    gemini_check: Optional[GeminiAmbiguityCheck] = None
    if vague_count < 2 and verification_score >= 45:
        gemini_check = _gemini_ambiguity_check(questions, cleaned_answers, lost, found)

    private_clue_passed = (not has_private_truth) or (per_scores[0] >= 0.50)

    # Strict deterministic approval gates (Gemini cannot override or approve weak/vague answers)
    if vague_count >= 2 or verification_score < 40 or matched_count == 0:
        status_val = "rejected"
        note = "Claimant responses did not match ownership details or were too vague."
    elif (
        verification_score >= 70
        and matched_count >= 2
        and vague_count == 0
        and private_clue_passed
        and (has_private_truth or matched_count == 3)
        and (gemini_check is None or gemini_check.assessment == "clear_match")
    ):
        status_val = "approved"
        note = "Deterministic verification passed across private and item-specific clues."
    else:
        status_val = "manual_review"
        note = (
            gemini_check.reason
            if gemini_check and gemini_check.reason
            else (
                "Public item details matched, but private ownership clue was incomplete; manual review required."
                if not private_clue_passed
                else "Answers were partially matching or ambiguous; manual review required."
            )
        )

    verification.claimant_id = claimant_id
    verification.submitted_answers = json.dumps(cleaned_answers)
    verification.verification_score = verification_score
    verification.verification_status = status_val
    verification.attempts_count += 1
    verification.verification_note = note

    if status_val == "approved":
        match.verification_status = "verified"
    elif status_val == "manual_review":
        match.verification_status = "manual_review"
    else:
        match.verification_status = "rejected"

    db.add(verification)
    db.add(match)
    db.commit()
    db.refresh(verification)

    event_map = {
        "approved": "verification_approved",
        "rejected": "verification_rejected",
        "manual_review": "verification_manual_review",
    }
    safe_notify(
        db,
        event_type=event_map[status_val],
        match_id=match.id,
        recipient_id=claimant_id or lost.reporter_contact or "campus-user",
        context={"score": verification_score},
    )
    return verification
