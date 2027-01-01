# kavanamaali.github.io

I am **Kavanamaali (కవనమాలి)**, Telugu author of eight books and traveller, and this is my personal website. It is built from my full Instagram archive: 1,202 posts, 283 videos and 4,385 stories.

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
| `videos.html` | My long YouTube videos, embedded |
| `journal.html`, `reels.html`, `stories.html` | The searchable archives |
| `assets/` | Styles, scripts, fonts, book covers. `js/world.js` is the 3D road and its milestones, `js/bike.js` is Agastya |
| `data/` | Captions and media lists that the archive pages read. `home.json` is a small copy of the newest posts and reels for the home page. `books.json` is what opens when a cover is tapped |
| `media/photos`, `media/videos`, `media/thumbs` | Post and reel media, by year |
| `media/captions` | Subtitles for videos that had them |
| `reels-1/` | Reels from 2025 on |
| `stories-1/`, `stories-2/` | Story media, up to June 2025 and from July 2025 |
| `tools/` | Scripts that turned the Instagram export into all of the above |

## Why there are four repositories

GitHub Pages limits a site to 1 GB, and a file to 100 MB. All of my media is about 3 GB, so the newer reels and the stories live in three more repositories: [`reels-1`](https://github.com/kavanamaali/reels-1), [`stories-1`](https://github.com/kavanamaali/stories-1) and [`stories-2`](https://github.com/kavanamaali/stories-2). With Pages switched on for each, GitHub serves them at `kavanamaali.github.io/reels-1/` and so on, which is exactly where this site looks. Visitors see one website. This repository ignores those folders.

One talk, 73 minutes long, is stored as three files because of the 100 MB limit (`tools/split.mjs`). The player joins them: the next part starts by itself.

About half of the stories are a single still picture with music. They are published as a photo plus a sound file, which is sharper and loads faster than a video.

## Publishing

`tools/publish.sh` works in two steps, run from Git Bash. It commits in small batches (40 MB or less, unless one video is larger), then pushes one commit at a time.

```
bash tools/publish.sh site             # show the plan
bash tools/publish.sh site --commit    # commit on this computer
bash tools/publish.sh site --push      # send to GitHub
```

Do the same with `reels-1`, `stories-1` and `stories-2` in place of `site`. Then switch on Pages for each under **Settings → Pages → Deploy from a branch → main**.

## Keeping it fast

- The home page reads `data/home.json` (about 20 KB) in place of the full lists. `tools/6-data.mjs` writes it.
- Each book cover has 400 and 520 pixel copies next to the 640 pixel one, and the browser picks the smallest that is still sharp on that screen. `tools/5-covers.mjs` writes them.
- The two Anek fonts are trimmed to the weights (400 to 800) and widths (85% to 100%) the site uses. Every letter is still in them. If you use a lighter weight or another width, put the full fonts from Google Fonts back and change the two `@font-face` lines in `assets/css/site.css`.
- Each page names the scripts, fonts and data it needs in its `<head>` (`preload` and `modulepreload`), so they download together. If you add or rename a script, update those lines.

## Adding a new YouTube video

Run `node tools/7-youtube.mjs`. It reads my channel, saves the new thumbnail and updates `data/videos.json`. To give the video a Telugu title, add a line to `tools/youtube-titles.json` and run it again.

## What opens when a cover is tapped

Tapping a cover turns it over into an open book: first a page or a taste of the book, then what readers said, then the Amazon button. Everything in it is one of my own posts, reels or stories. The lists are at the top of `tools/8-books.mjs`, one line per book: `p:`, `r:` or `s:` (post, reel, story) followed by the id of its first picture, which is the number after `#p=` in the address bar when that post is open on the site. Change a list, then run `node tools/8-books.mjs` to write `data/books.json`.

When Kalahaprastham is out, give book 9 its cover and Amazon button in `index.html` like the other eight, and add its readers' responses to the list.

## Rebuilding from a newer export

Unzip the Instagram export (HTML format) into this folder. You need Node 20 or later and ffmpeg. Set `FFMPEG_DIR` if ffmpeg is not on your PATH.

```
cd tools && npm install && cd ..
node tools/1-manifest.mjs
node tools/2-probe.mjs
node tools/3-stills.mjs check && node tools/3-stills.mjs list && node tools/3-stills.mjs make
node tools/3-images.mjs all main && node tools/3-images.mjs all story
node tools/4-videos.mjs main && node tools/4-videos.mjs story
node tools/5-covers.mjs
node tools/6-data.mjs
node tools/8-books.mjs
```

Every step skips work that is already done. The last one reports any file the site needs but cannot find.

**Never commit the `instagram-*` folders or zips.** They contain private account data. `.gitignore` already excludes them.
