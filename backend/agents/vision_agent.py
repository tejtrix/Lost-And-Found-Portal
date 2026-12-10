import json
import mimetypes
import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from google import genai
from google.genai import types

from schemas import VisionAnalysisResult

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)


class VisionAgentError(Exception):
    """Raised when Gemini Vision analysis cannot be completed."""


def _guess_mime_type(image_path: Path, explicit_mime: Optional[str] = None) -> str:
    if explicit_mime and explicit_mime.startswith("image/"):
        return explicit_mime
    guessed, _ = mimetypes.guess_type(str(image_path))
    if guessed and guessed.startswith("image/"):
        return guessed
    return "image/jpeg"


def analyze_item_image(
    image_path: Path,
    mime_type: Optional[str] = None,
    context_hint: Optional[str] = None,
) -> VisionAnalysisResult:
    """
    Analyze an uploaded item photograph using the Google Gemini API
    and return a validated structured VisionAnalysisResult.
    """
    load_dotenv(dotenv_path=ENV_PATH, override=True)
    api_key = os.getenv("GOOGLE_API_KEY", "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        raise VisionAgentError(
            "GOOGLE_API_KEY is missing or not configured in backend/.env."
        )

    if not image_path.exists():
        raise VisionAgentError("Uploaded image file could not be located on disk.")

    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    resolved_mime = _guess_mime_type(image_path, mime_type)

    try:
        image_bytes = image_path.read_bytes()
    except OSError as exc:
        raise VisionAgentError(f"Failed to read uploaded image: {exc}") from exc

    prompt = (
        "You are the Vision Agent for a campus Lost & Found Detective platform. "
        "Inspect the uploaded item photograph carefully and extract structured details.\n"
        "1. Identify a concise item_name.\n"
        "2. Classify category into one of: Electronics, Water Bottles, Bags & Backpacks, "
        "Accessories & Wallets, Keys & ID Cards, Books & Stationery, or Other.\n"
        "3. Identify brand if visible or recognizable (otherwise 'Unknown').\n"
        "4. Identify primary and secondary color(s).\n"
        "5. List 3-5 distinctive visual features (stickers, scratches, patterns, accessories, text).\n"
        "6. Write a clear, concise 1-2 sentence description suitable for lost & found matching."
    )
    if context_hint:
        prompt += f"\nReporter context hint: {context_hint}"

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=[
                types.Part.from_bytes(data=image_bytes, mime_type=resolved_mime),
                prompt,
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=VisionAnalysisResult,
                temperature=0.2,
            ),
        )
    except Exception as exc:
        raise VisionAgentError(
            f"Gemini Vision API call failed ({type(exc).__name__}): {exc}"
        ) from exc

    raw_text = (getattr(response, "text", None) or "").strip()
    if not raw_text:
        raise VisionAgentError("Gemini Vision API returned an empty response.")

    try:
        parsed = json.loads(raw_text)
        return VisionAnalysisResult.model_validate(parsed)
    except Exception as exc:
        raise VisionAgentError(
            f"Failed to parse structured Gemini Vision output: {exc}"
        ) from exc
