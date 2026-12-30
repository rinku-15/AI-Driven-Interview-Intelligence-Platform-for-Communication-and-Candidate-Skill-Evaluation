
import os
import re
import shutil
import subprocess
from pathlib import Path
from wave import open as open_wav


# =========================================================
# FFMPEG CONFIGURATION
# =========================================================

# Priority:
# 1. FFMPEG_PATH environment variable
# 2. FFmpeg available in system PATH
# 3. None if unavailable
#
# No machine-specific hardcoded paths.

_configured_ffmpeg = os.getenv("FFMPEG_PATH")

FFMPEG_PATH = (
    _configured_ffmpeg
    if _configured_ffmpeg and Path(_configured_ffmpeg).is_file()
    else shutil.which("ffmpeg")
)


# =========================================================
# AUDIO ANALYSIS
# =========================================================

def analyze_interview_audio(
    audio_path: str,
    transcript: str | None = None,
    silence_threshold_db: int = -35,
    minimum_silence_seconds: float = 0.3,
    hesitation_pause_seconds: float = 0.5,
):
    """
    Analyze observable speech and silence patterns.

    Features:
    - Audio duration
    - Speech duration estimate
    - Silence detection
    - Internal pause detection
    - Long pause detection
    - Transcript word count
    - Approximate speaking rate (WPM)

    Important:
    Silence and pauses are delivery indicators.
    They do not independently measure confidence or emotion.
    """

    path = Path(audio_path)

    # -----------------------------------------------------
    # 1. VALIDATE INPUT
    # -----------------------------------------------------

    if not path.exists() or not path.is_file():
        return {
            "status": "error",
            "message": "Audio file not found.",
        }

    if path.stat().st_size == 0:
        return {
            "status": "error",
            "message": "Audio file is empty.",
        }

    if not FFMPEG_PATH:
        return {
            "status": "error",
            "message": (
                "FFmpeg executable not found. "
                "Install FFmpeg or configure FFMPEG_PATH."
            ),
        }

    if silence_threshold_db >= 0:
        return {
            "status": "error",
            "message": "Silence threshold must be below 0 dB.",
        }

    if minimum_silence_seconds <= 0:
        return {
            "status": "error",
            "message": "Minimum silence duration must be positive.",
        }

    if hesitation_pause_seconds <= 0:
        return {
            "status": "error",
            "message": "Hesitation pause duration must be positive.",
        }

    try:

        # -------------------------------------------------
        # 2. READ WAV METADATA
        # -------------------------------------------------

        with open_wav(str(path), "rb") as wav_file:

            sample_rate = wav_file.getframerate()
            total_frames = wav_file.getnframes()
            channels = wav_file.getnchannels()

            if wav_file.getcomptype() != "NONE":
                raise ValueError(
                    "Unsupported WAV compression format."
                )

        if sample_rate <= 0 or channels <= 0:
            raise ValueError("Invalid WAV audio metadata.")

        duration = total_frames / sample_rate

        if duration <= 0:
            raise ValueError("Audio recording has no duration.")

        # -------------------------------------------------
        # 3. DETECT SILENCE USING FFMPEG
        # -------------------------------------------------

        command = [
            str(FFMPEG_PATH),
            "-hide_banner",
            "-nostats",
            "-i",
            str(path),
            "-af",
            (
                f"silencedetect=noise={silence_threshold_db}dB:"
                f"d={minimum_silence_seconds}"
            ),
            "-f",
            "null",
            "-"
        ]

        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
            timeout=300,
        )

        if result.returncode != 0:

            return {
                "status": "error",
                "message": "FFmpeg audio analysis failed.",
                "details": result.stderr[-1500:],
            }

        output = result.stderr

        # -------------------------------------------------
        # 4. EXTRACT SILENCE INTERVALS
        # -------------------------------------------------

        starts = re.findall(
            r"silence_start:\s*([0-9.]+)",
            output,
        )

        ends = re.findall(
            r"silence_end:\s*([0-9.]+)",
            output,
        )

        intervals = []
        end_index = 0

        for start_value in starts:

            start = float(start_value)

            # Find the next matching silence_end.

            while (
                end_index < len(ends)
                and float(ends[end_index]) < start
            ):
                end_index += 1

            if end_index < len(ends):

                end = float(ends[end_index])
                end_index += 1

            else:

                # Silence continues until recording ends.
                end = duration

            start = max(0.0, min(start, duration))
            end = max(start, min(end, duration))

            if end > start:

                intervals.append({
                    "start_seconds": round(start, 2),
                    "end_seconds": round(end, 2),
                    "duration_seconds": round(end - start, 2),
                })

        # -------------------------------------------------
        # 5. CALCULATE SILENCE AND SPEECH DURATION
        # -------------------------------------------------

        total_silence = sum(
            item["duration_seconds"]
            for item in intervals
        )

        # Avoid impossible duration values due to rounding.
        total_silence = min(total_silence, duration)

        speech_duration = max(
            0.0,
            duration - total_silence,
        )

        silence_percentage = (
            total_silence / duration * 100
            if duration > 0
            else 0.0
        )

        # -------------------------------------------------
        # 6. INTERNAL PAUSE DETECTION
        # -------------------------------------------------

        # Exclude silence at the beginning and end.
        internal_pauses = [
            item
            for item in intervals
            if (
                item["start_seconds"] > 0.1
                and item["end_seconds"] < duration - 0.1
            )
        ]

        long_pauses = [
            item
            for item in internal_pauses
            if (
                item["duration_seconds"]
                >= hesitation_pause_seconds
            )
        ]

        average_pause = (
            sum(
                item["duration_seconds"]
                for item in internal_pauses
            ) / len(internal_pauses)
            if internal_pauses
            else 0.0
        )

        # -------------------------------------------------
        # 7. TRANSCRIPT ANALYSIS
        # -------------------------------------------------

        word_count = None
        speaking_rate_wpm = None

        if isinstance(transcript, str):

            words = re.findall(
                r"\b[\w']+\b",
                transcript,
                flags=re.UNICODE,
            )

            word_count = len(words)

            if speech_duration > 0:

                speaking_rate_wpm = round(
                    (word_count / speech_duration) * 60,
                    2,
                )

        # -------------------------------------------------
        # 8. BUILD RESULT
        # -------------------------------------------------

        return {
            "status": "success",

            "audio_duration_seconds": round(
                duration, 2
            ),

            "sample_rate": sample_rate,

            "channels": channels,

            "speech_duration_seconds": round(
                speech_duration, 2
            ),

            "total_silence_seconds": round(
                total_silence, 2
            ),

            "silence_percentage": round(
                silence_percentage, 2
            ),

            "total_internal_pauses": len(
                internal_pauses
            ),

            "long_pause_count": len(
                long_pauses
            ),

            "average_internal_pause_seconds": round(
                average_pause, 2
            ),

            "internal_pause_details": internal_pauses,

            "long_pause_details": long_pauses,

            "transcript_word_count": word_count,

            "speaking_rate_wpm": speaking_rate_wpm,

            "limitations": [
                (
                    "Silence detection identifies low-volume "
                    "intervals, not necessarily hesitation."
                ),
                (
                    "Background noise and microphone quality "
                    "can affect silence detection."
                ),
                (
                    "Speaking rate requires a transcript and "
                    "is an approximate measurement."
                ),
                (
                    "Pauses alone cannot establish psychological "
                    "confidence or emotion."
                ),
                (
                    "Speaking rate is calculated using estimated "
                    "speech duration and may vary with detection accuracy."
                ),
            ],
        }

    # -----------------------------------------------------
    # 9. ERROR HANDLING
    # -----------------------------------------------------

    except subprocess.TimeoutExpired:

        return {
            "status": "error",
            "message": "Audio analysis timed out.",
        }

    except FileNotFoundError:

        return {
            "status": "error",
            "message": "FFmpeg executable or audio file not found.",
        }

    except Exception as exc:

        return {
            "status": "error",
            "message": str(exc),
        }
