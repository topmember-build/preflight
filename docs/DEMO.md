# 2:27 demo video

> The demo project is kept locally and is not part of this repository. This document describes the finished film and the local finishing workflow. All paths under `demo/` refer to that local folder.

The finished master is `demo/out/preflight-demo-final-loud.mp4`: 1920x1080, 30 fps, H.264 Main, 147.0 seconds, AAC 256 kbps stereo. It carries the human voiceover, the original music bed and the sound design. Integrated loudness is -14.1 LUFS with a -1.4 dBTP peak, which suits YouTube. The video stream is frame-identical to the silent master; only the audio was normalized.

An unnormalized copy of the same export is kept as `demo/out/preflight-demo-final.mp4` at -18.6 LUFS. The silent picture remains `demo/out/preflight-demo.mp4`, and `demo/out/preflight-demo-sound.mp4` is the music and effects mix without voice.

## The story

The film follows one position through one night, then widens to the whole wallet.

1. It is 2:14 in the morning and the token is up 38%. The trader wants out.
2. The pool looks deep enough, but the exit costs 9.8% and takes two days. Preflight says no-go.
3. The limit is explained: the 9.8% cost is past the 5% hard line, and the max safe exit is $3,350.
4. The same $20,000 is run against a live token with real depth. It clears.
5. The model is proved: the curve, the route, and the Jupiter check.
6. The same question scales to the whole wallet.
7. Close on the promise: know your exit before you enter.

## What the film shows

The picture is built from real screenshots of the running app, not a mockup:

- **Thin pool:** the frozen 4 Dec WOJAK snapshot, labeled `FROZEN SNAPSHOT` on screen. Exit cost 9.8%, worst window 17.7%, 2.0 days, max safe $3,350 on a $378k pool with $189k on the sell side.
- **Deep pool:** live FARTCOIN data captured from the deployment. Cleared, 1.4% exit cost, 2.5% worst window, 12h 40m, $1.8M sell-side depth, max safe $30,900, 8 pools, $19,270 to the deepest Raydium book. Jupiter validation shows a 0.5 pp median gap and a +8 bps CoinGecko reconciliation.
- **Wallet:** the labeled sample wallet. $42,900 paper value, $35,831 exit value, 83.5% kept.

The film is rendered from `demo/film.html`, a 14-scene canvas deck at 1920x1080. Camera moves, lower thirds, brackets and chapter cards are part of the master, so nothing needs to be re-timed in the editor.

## Timeline

| Time | Scene | On screen |
| --- | --- | --- |
| 0:00 | Title | `Know your exit before you enter.` |
| 0:05 | 2:14 AM | `Your token is up 38%. Now try to get out.` |
| 0:12 | The exit | WOJAK `NO-GO`, 9.8% exit, $3,350 max safe |
| 0:30 | The limit | 9.8% past the 5% hard line, the three-tier ladder |
| 0:40 | Transition | `Same $20,000. A token with real depth.` |
| 0:44 | The check | FARTCOIN `CLEARED`, 1.4%, $30,900 |
| 1:00 | The proof | Cost vs size, 2% line, max safe dot |
| 1:15 | The route | 8 pools, 96% to Raydium, routed volume sets the clock |
| 1:29 | The audit | Model inputs, Jupiter quote check, price reconciliation |
| 1:39 | Validation | `A model is not a promise.` |
| 1:44 | The wallet | Sample wallet, $42,900 paper, $35,831 exit |
| 2:03 | The stack | CoinGecko, Jupiter, Helius, server-side only |
| 2:13 | Tagline | `Know your exit before you enter.` |
| 2:19 | End card | Live URL, repo, three guarantees |

## Voiceover and captions

- `demo/VOICEOVER.md`: full script with timecodes, pronunciation, story beats and honesty notes.
- `demo/preflight-demo.srt`: matching captions for YouTube.
- `demo/CLIPCHAMP.md`: import, record, music, export and upload steps.

Read at a warm pace. The script is about 315 words, which leaves roughly 15 to 20 seconds of air across 2:27. The delivered read is a human woman with a United States accent, warm and lightly cheerful, mixed about 4 to 5 dB above the bed.

## Soundtrack

The music and sound design are generated from scratch with numpy in `demo/audio/build_audio.py`. There are no samples, no third-party tracks and no attribution requirement.

- `demo/audio/music.wav`: the ambient bed, 147.0 seconds.
- `demo/audio/sfx.wav`: whooshes, impacts, ticks and chimes, timed to the cuts.
- `demo/audio/mix.wav`: the two stems summed, about -22 LUFS integrated with peaks near -5 dBFS.
- `demo/out/preflight-demo-sound.mp4`: the silent master with `mix.wav` attached.

The cue times live in `demo/audio/cue-sheet.json` and are regenerated with the WAV files. Rebuild with:

```bash
python demo/audio/build_audio.py
ffmpeg -y -i demo/audio/music-dry.wav -af "highpass=f=50,bass=g=-2:f=110,treble=g=3:f=2500,aecho=0.75:0.6:70|140|280:0.34|0.22|0.13,lowpass=f=14000,loudnorm=I=-24:TP=-3:LRA=11" -t 147 -c:a pcm_s24le demo/audio/music.wav
ffmpeg -y -i demo/audio/sfx-dry.wav -af "aecho=0.7:0.5:45|90|180:0.26|0.15|0.08,lowpass=f=9500,highpass=f=42,volume=18.6dB" -t 147 -c:a pcm_s24le demo/audio/sfx.wav
ffmpeg -y -i demo/audio/music.wav -i demo/audio/sfx.wav -filter_complex "[0:a][1:a]amix=inputs=2:duration=longest:normalize=0[m]" -map "[m]" -t 147 -c:a pcm_s24le demo/audio/mix.wav
```

Then mux the picture without re-encoding it:

```bash
ffmpeg -y -i demo/out/preflight-demo.mp4 -i demo/audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart demo/out/preflight-demo-sound.mp4
```

The WAV files are generated artifacts and are gitignored. The script and cue sheet are committed.

## Honesty notes

- The thin-pool segment is a frozen snapshot and says so on screen. Do not call it live.
- The deep segment is live FARTCOIN data from the deployment at capture time. The numbers above are the ones in the picture.
- The wallet is a labeled sample, not a customer.
- The Jupiter median gap in the film is 0.5 pp because that is what the app screenshot reports. Do not substitute a different number.
- Time to exit uses the 24h volume of the pools the sale routes through, not the token's global 24h volume. The header volume includes venues the sale cannot touch.
- The verdict ladder is 2% cost and 24h for clear, up to 5% and 7 days for caution, and a no-go above either hard line or on a hard flag. The max safe size is the largest size that clears the 2% and 24h targets.
- The thin case is a no-go because the exit costs 9.8%, past the 5% hard line. The 6.0x multiple is context, not the cause.

## Re-rendering the film

Only needed if the UI or the numbers change. The 2x page captures behind the film are local working files and are not committed, so a re-render needs a fresh capture pass first.

1. Serve the local project over HTTP and open `demo/film.html`.
2. Add `?t=50` to freeze a timestamp.
3. Add `#record` to render all 4410 frames through WebCodecs and download a clean 30 fps MP4. This is an offline frame-by-frame encode, not a screen recording, so the duration and frame rate are exact. A short test run is `?duration=12#record`.
4. Check duration, resolution and frame rate with `ffprobe` before uploading. The master should report 147.0 seconds and 4410 frames.

The offline encoder uses [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) (MIT), vendored in `demo/vendor-mp4-muxer.js`.

If WebCodecs is unavailable, the page falls back to MediaRecorder. That path produces a fragmented MP4 with a zero duration in `mvhd`; remux and normalize it before use:

```bash
ffmpeg -i preflight-demo.mp4 -c copy -movflags +faststart preflight-demo-remux.mp4
ffmpeg -i preflight-demo-remux.mp4 -an -r 30 -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -profile:v high -level 4.1 -movflags +faststart preflight-demo.mp4
```

## Upload

1. Follow `demo/CLIPCHAMP.md`.
2. Upload `demo/out/preflight-demo-final-loud.mp4` to YouTube as Unlisted.
3. Add `demo/preflight-demo.srt` as English subtitles.
4. Put the link in the README line `Demo video:` and in the Superteam submission.

Uploaded: <https://youtu.be/ghGVFZxYT0E> (Unlisted).
