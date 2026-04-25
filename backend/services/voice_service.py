"""
Voice services: AWS Transcribe (STT) and AWS Polly (TTS).

In-memory audio cache keyed by SHA-256 of clean text avoids re-calling Polly
for the same speakable content within a server lifetime.
"""

import asyncio
import base64
import hashlib
import json
import logging
import re
import urllib.request
import uuid

import boto3
from botocore.exceptions import ClientError

from config import settings

log = logging.getLogger(__name__)

_MEDIA_FORMAT_MAP = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/mp4": "mp4",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
}

# SHA-256 prefix → synthesize_speech result dict
_audio_cache: dict[str, dict] = {}

# Strip emojis and markdown before sending to TTS
_EMOJI_RE = re.compile(
    "["
    "\U0001F600-\U0001F64F"
    "\U0001F300-\U0001F5FF"
    "\U0001F680-\U0001F6FF"
    "\U0001F1E0-\U0001F1FF"
    "\U00002600-\U000026FF"
    "\U00002700-\U000027BF"
    "\U0001F900-\U0001F9FF"
    "\U00010000-\U0010FFFF"
    "]+",
    re.UNICODE,
)
_MARKDOWN_RE = re.compile(r"[*_`#\[\]>|\\]+")
_MULTI_SPACE_RE = re.compile(r"\s{2,}")


def strip_for_speech(text: str) -> str:
    """Remove emojis, markdown symbols, and extra whitespace."""
    text = _EMOJI_RE.sub("", text)
    text = _MARKDOWN_RE.sub("", text)
    text = _MULTI_SPACE_RE.sub(" ", text)
    return text.strip()


def _cache_key(text: str, voice_id: str, engine: str) -> str:
    payload = f"{text}|{voice_id}|{engine}"
    return hashlib.sha256(payload.encode()).hexdigest()[:24]


def _boto_kwargs() -> dict:
    kw = {
        "region_name": settings.aws_default_region,
        "aws_access_key_id": settings.aws_access_key_id or None,
        "aws_secret_access_key": settings.aws_secret_access_key or None,
    }
    if settings.aws_session_token:
        kw["aws_session_token"] = settings.aws_session_token
    return kw


async def transcribe_audio(audio_bytes: bytes, content_type: str) -> dict:
    """
    Upload audio to S3, run AWS Transcribe, poll up to 45 s.
    Returns {transcript, use_browser_fallback: False} or
            {transcript: None, use_browser_fallback: True}.
    """
    if not settings.aws_location_enabled:
        return {"transcript": None, "use_browser_fallback": True}

    media_format = _MEDIA_FORMAT_MAP.get(content_type, "webm")
    job_name = f"voice-{uuid.uuid4().hex}"
    s3_key = f"voice-temp/{job_name}.{media_format}"

    try:
        kw = _boto_kwargs()
        s3 = boto3.client("s3", **kw)
        s3.put_object(Bucket=settings.aws_s3_bucket, Key=s3_key, Body=audio_bytes)

        transcribe = boto3.client("transcribe", **kw)
        transcribe.start_transcription_job(
            TranscriptionJobName=job_name,
            LanguageCode="en-US",
            MediaFormat=media_format,
            Media={"MediaFileUri": f"s3://{settings.aws_s3_bucket}/{s3_key}"},
        )

        for _ in range(15):
            await asyncio.sleep(3)
            resp = transcribe.get_transcription_job(TranscriptionJobName=job_name)
            status = resp["TranscriptionJob"]["TranscriptionJobStatus"]
            if status == "COMPLETED":
                result_uri = resp["TranscriptionJob"]["Transcript"]["TranscriptFileUri"]
                with urllib.request.urlopen(result_uri) as f:
                    data = json.load(f)
                transcript = data["results"]["transcripts"][0]["transcript"]
                _cleanup_s3(s3, s3_key)
                return {"transcript": transcript, "use_browser_fallback": False}
            if status == "FAILED":
                log.warning("Transcribe job %s failed", job_name)
                break

        _cleanup_s3(s3, s3_key)

    except ClientError as exc:
        log.warning("AWS Transcribe error: %s", exc)

    return {"transcript": None, "use_browser_fallback": True}


async def synthesize_speech(text: str) -> dict:
    """
    Synthesize speech via AWS Polly (neural, configurable voice) with in-memory caching.
    Falls back gracefully when AWS is unavailable.

    Always returns:
      {audio_base64, content_type, use_browser_fallback, summary_text}
    """
    clean = strip_for_speech(text)
    if not clean:
        return {"audio_base64": None, "use_browser_fallback": True, "summary_text": text}

    voice_id = settings.aws_polly_voice_id
    engine = settings.aws_polly_engine
    key = _cache_key(clean, voice_id, engine)

    if key in _audio_cache:
        return _audio_cache[key]

    if not settings.aws_location_enabled:
        result = {"audio_base64": None, "use_browser_fallback": True, "summary_text": clean}
        _audio_cache[key] = result
        return result

    # Neural-voice fallback chain: configured voice → Joanna neural → browser
    # We never fall back to standard engine — it sounds robotic.
    _NEURAL_FALLBACKS = ["Joanna", "Amy"]

    try:
        polly = boto3.client("polly", **_boto_kwargs())

        voices_to_try = [voice_id] + [v for v in _NEURAL_FALLBACKS if v != voice_id]
        resp = None
        used_voice = voice_id
        for v in voices_to_try:
            try:
                resp = polly.synthesize_speech(
                    Text=clean,
                    OutputFormat="mp3",
                    VoiceId=v,
                    Engine=engine,
                )
                used_voice = v
                break
            except ClientError as inner:
                log.warning("Polly %s/%s failed (%s), trying next voice", v, engine, inner.response["Error"]["Code"])

        if resp is None:
            raise ClientError({"Error": {"Code": "AllVoicesFailed", "Message": "No neural voice succeeded"}}, "SynthesizeSpeech")

        if used_voice != voice_id:
            log.info("Used fallback Polly voice %s instead of %s", used_voice, voice_id)

        audio_bytes = resp["AudioStream"].read()
        result = {
            "audio_base64": base64.b64encode(audio_bytes).decode(),
            "content_type": "audio/mpeg",
            "use_browser_fallback": False,
            "summary_text": clean,
        }
        _audio_cache[key] = result
        return result

    except ClientError as exc:
        log.warning("AWS Polly unavailable (%s) — browser fallback", exc.response["Error"]["Code"])
        result = {"audio_base64": None, "use_browser_fallback": True, "summary_text": clean}
        _audio_cache[key] = result
        return result


def _cleanup_s3(s3_client, key: str) -> None:
    try:
        s3_client.delete_object(Bucket=settings.aws_s3_bucket, Key=key)
    except Exception:
        pass
