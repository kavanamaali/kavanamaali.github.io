# kavanamaali.github.io

The personal website of **Kavanamaali (కవనమాలి)**, Telugu author of eight books and traveller. It is built from his full Instagram archive: 1,202 posts, 283 videos and 4,385 stories.

It is a plain static site. There is no build step on GitHub, no tracking, and fonts and three.js are hosted here. The only outside request is to YouTube, and only after a visitor presses play.

## Preview on your computer

Right-click `serve.ps1` and choose **Run with PowerShell**, or run:

```
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Then open <http://localhost:8080>. Opening the HTML files directly will not work, because browsers block scripts on `file://` pages.

## What is where

| Path | Contents |
| --- | --- |
| `index.html` | Home: the road through the eight books, the rides, latest posts, about |
| `videos.html` | His long YouTube videos, embedded |
| `journal.html`, `reels.html`, `stories.html` | The searchable archives |
| `assets/` | Styles, scripts, fonts, book covers |
| `data/` | Captions and media lists that the archive pages read |
| `media/photos`, `media/videos`, `media/thumbs` | Post and reel media, by year |
| `media/captions` | Subtitles for videos that had them |
| `stories-1/`, `stories-2/` | Story media, up to 2024 and from 2025 |
| `tools/` | Scripts that turned the Instagram export into all of the above |

## Why stories are separate repositories

GitHub Pages limits a site to 1 GB, and a file to 100 MB. The stories hold 15 hours of video, so they live in two more repositories, `stories-1` and `stories-2`. With Pages switched on for each, GitHub serves them at `kavanamaali.github.io/stories-1/` and `/stories-2/`, which is exactly where this site looks. They are ignored by this repository.

## Publishing

`tools/publish.sh` works in two steps, run from Git Bash. It commits in small batches (40 MB or less, unless one video is larger), then pushes one commit at a time.

```
bash tools/publish.sh site             # show the plan
bash tools/publish.sh site --commit    # commit on this computer
bash tools/publish.sh site --push      # send to GitHub
```

Do the same with `stories-1` and `stories-2` in place of `site`. Create those two empty repositories on GitHub first, then switch on Pages for each under **Settings → Pages → Deploy from a branch → main**.

## Adding a new YouTube video

Run `node tools/7-youtube.mjs`. It reads his channel, saves the new thumbnail and updates `data/videos.json`. To give the video a Telugu title, add a line to `tools/youtube-titles.json` and run it again.

## Rebuilding from a newer export

Unzip the Instagram export (HTML format) into this folder. You need Node 20 or later and ffmpeg. Set `FFMPEG_DIR` if ffmpeg is not on your PATH.

```
cd tools && npm install && cd ..
node tools/1-manifest.mjs
node tools/2-probe.mjs
node tools/3-images.mjs all main && node tools/3-images.mjs all story
node tools/4-videos.mjs main && node tools/4-videos.mjs story
node tools/5-covers.mjs
node tools/6-data.mjs
```

Every step skips work that is already done. The last one reports any file the site needs but cannot find.

**Never commit the `instagram-*` folders or zips.** They contain private account data. `.gitignore` already excludes them.
