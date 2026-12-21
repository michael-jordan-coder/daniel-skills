# Lessons

- A local recording served with `python3 -m http.server` gave 313 "captured" frames in 0 seconds, all frame 0. That server ignores HTTP range requests, so Chrome cannot seek the video. Use a range-aware server (`npx http-server`) or load the file as a blob URL. A capture that finishes impossibly fast means seeking failed.
