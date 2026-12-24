"""Single word in via stdin, MP3 out via stdout. No audio files are created."""
import asyncio
import sys
import edge_tts

async def speak():
    voices = {"en-US": "en-US-JennyNeural", "en-GB": "en-GB-SoniaNeural"}
    word = sys.stdin.buffer.read(61).decode("ascii")
    stream = edge_tts.Communicate(word, voices[sys.argv[1]], connect_timeout=6, receive_timeout=10)
    async for part in stream.stream():
        if part["type"] == "audio":
            sys.stdout.buffer.write(part["data"])

asyncio.run(speak())
