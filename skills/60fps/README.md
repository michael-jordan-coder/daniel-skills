# 60fps

A Claude Code skill that watches a video frame by frame, 60 frames for every second, instead of guessing from a few stills.

![Contact sheet of a 3.25 second clip at 60 fps: 15 frames per row, two hard cuts, and a disc that eases to a stop](docs/images/contact-sheet.png)

Each row is a quarter second. Cuts show up as a sudden change between frames, easing as shrinking steps.

## Install

```bash
git clone https://github.com/michael-jordan-coder/daniel-skills.git
mkdir -p ~/.claude/skills
cp -R daniel-skills/skills/60fps ~/.claude/skills/
```

- **For links:** [Claude in Chrome](https://claude.com/chrome). The frames are read from the video in your own browser.
- **For local files:** ffmpeg and uv.

```bash
brew install ffmpeg uv
```

## Use

Paste a link or a file path and ask Claude to watch it, or call the skill directly:

```text
/60fps https://www.youtube.com/watch?v=<id>
/60fps ~/Movies/demo.mp4
```

It takes YouTube, Vimeo, any page with an HTML5 video, and local video files such as `.mp4`, `.mov` or `.webm`. You get back the cuts, easing, rhythm, color and type, with timestamps.

Videos made at 30 fps or less are read at 30, since 60 would only repeat frames. DRM video such as Netflix falls back to screenshots at a lower rate.
