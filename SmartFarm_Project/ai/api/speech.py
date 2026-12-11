import asyncio
import logging
from fastapi import HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)
VOICES = {'mr': 'mr-IN-AarohiNeural', 'hi': 'hi-IN-SwaraNeural', 'en': 'en-IN-NeerjaNeural'}

class SpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=12000)
    language: str

async def generate(text, voice):
    import edge_tts
    chunks = bytearray()
    async for part in edge_tts.Communicate(text, voice).stream():
        if part['type'] == 'audio':
            chunks.extend(part['data'])
    if not chunks:
        raise RuntimeError('Empty audio output')
    return bytes(chunks)

def register_speech(app):
    @app.post('/speech')
    async def speech(req: SpeechRequest):
        if req.language not in VOICES:
            raise HTTPException(400, 'Unsupported speech language')
        try:
            audio = await asyncio.wait_for(generate(req.text, VOICES[req.language]), timeout=20)
            return Response(content=audio, media_type='audio/mpeg')
        except asyncio.TimeoutError:
            raise HTTPException(504, 'Voice generation timed out. Try Read aloud again.')
        except Exception:
            logger.exception('Speech generation failed')
            raise HTTPException(502, 'Speech generation failed; see backend terminal.')
