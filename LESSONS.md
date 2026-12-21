# Lessons

- Homebrew's `ffmpeg` can come without the `drawtext` filter, so it cannot write timestamps on frames. `scripts/sheets.py` only decodes with ffmpeg and draws the sheet and its times with Pillow.
