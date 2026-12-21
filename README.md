# 60fps

A Claude Code skill that watches a video frame by frame, 60 frames for every second, instead of guessing from a few stills.

![Contact sheet of a 3.25 second clip at 60 fps: 15 frames per row, two hard cuts, and a disc that eases to a stop](docs/images/contact-sheet.png)

Each row is a quarter second. Cuts show up as a sudden change between frames, easing as shrinking steps.

## Install

```bash
git clone https://github.com/michael-jordan-coder/60fps.git ~/.claude/skills/60fps
```

It needs [Claude in Chrome](https://claude.com/chrome), because the frames are read from the video in your own browser.

## Use

Paste a link and ask Claude to watch it, or call the skill directly:

```text
/60fps https://www.youtube.com/watch?v=<id>
```

It takes YouTube, Vimeo, any page with an HTML5 video, and local `.mp4`, `.mov` or `.webm` files. You get back the cuts, easing, rhythm, color and type, with timestamps.

Videos made at 30 fps or less are read at 30, since 60 would only repeat frames. DRM video such as Netflix falls back to screenshots at a lower rate.
