import os
import json
import time
import logging
from typing import Type, TypeVar, Optional
from pydantic import BaseModel

logger = logging.getLogger("nexora.gemini")
T = TypeVar("T", bound=BaseModel)

try:
    from google import genai
    from google.genai import types
    GENAI_SDK_AVAILABLE = True
except ImportError:
    GENAI_SDK_AVAILABLE = False


class GeminiService:
    def __init__(self) -> None:
        self.api_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
        self.client = None
        if GENAI_SDK_AVAILABLE and self.api_key:
            try:
                self.client = genai.Client(api_key=self.api_key)
                logger.info(f"Initialized Google Gen AI SDK with model={self.model}")
            except Exception as exc:
                logger.warning(f"Failed to initialize Gemini client: {exc}")

    @property
    def is_configured(self) -> bool:
        return self.client is not None

    def generate_structured(
        self,
        system_instruction: str,
        user_content: str,
        schema: Type[T],
        fallback: T,
        max_retries: int = 2,
    ) -> T:
        if not self.is_configured:
            return fallback

        delay = 1.0
        for attempt in range(max_retries + 1):
            try:
                response = self.client.models.generate_content(
                    model=self.model,
                    contents=user_content,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        response_mime_type="application/json",
                        response_schema=schema,
                        temperature=0.2,
                    ),
                )
                if response.usage_metadata:
                    logger.info(
                        f"Gemini tokens: prompt={response.usage_metadata.prompt_token_count}, "
                        f"candidates={response.usage_metadata.candidates_token_count}"
                    )
                raw = response.text or "{}"
                parsed = schema.model_validate(json.loads(raw))
                return parsed
            except Exception as exc:
                logger.warning(f"Gemini call attempt {attempt + 1} failed: {exc}")
                if attempt < max_retries:
                    time.sleep(delay)
                    delay *= 2
                else:
                    return fallback
        return fallback
