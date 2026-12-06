# Clipchamp finishing guide

The master `demo/out/preflight-demo.mp4` is 1920x1080, 30 fps, H.264, 2:27, silent by design. You add the soundtrack and the voice. Do not re-time the picture.

## What you need

- `demo/out/preflight-demo.mp4` (silent picture)
- `demo/out/preflight-demo-sound.mp4` (picture with the full mix already attached)
- `demo/audio/music.wav` and `demo/audio/sfx.wav` (separate stems for a voiceover)
- `demo/VOICEOVER.md` (read this)
- `demo/preflight-demo.srt` (optional captions for YouTube)
- A microphone. A phone headset or USB mic is enough. Record in a quiet room, close to the mic, with a soft surface behind you.

## 1. Start the project

1. Open Clipchamp and choose **Create a new video**.
2. Click **Import media** and select `preflight-demo.mp4`.
3. Drag it to the timeline. Confirm the project reads **1920x1080** and **30 fps** in the export panel.
4. Play the first 5 seconds once. You should see the title and the progress bar moving. The file has no audio track, so the timeline is silent.

## 2. Record the voiceover

Record in one pass if you can. It keeps the energy even and saves an hour of splicing.

1. Put the playhead at **00:00**.
2. In Clipchamp, open **Record & create > Audio** and pick your microphone.
3. Have `VOICEOVER.md` open on a second screen or phone. Read each block when its scene starts.
4. Stop at **02:27**.
5. If a line lands late, do not stretch the video. Re-record that block and place the new take on an audio track under the picture, nudged to the timecode.

If Clipchamp's recorder fights you, record with Windows **Voice Recorder** or your phone, import the file, and cut the dead air between blocks. The timecodes in `VOICEOVER.md` are the edit points.

### Timing checkpoints

| Scene starts | Your line should be finishing |
| --- | --- |
| 00:00 title | "Almost nobody prices the way out." |
| 00:05 2:14 AM | "You hit sell." |
| 00:12 the exit | "Two days to sell. No-go." |
| 00:30 the limit | "Past 5% or 7 days, no-go." |
| 00:40 transition | "A token with real depth." |
| 00:44 the check | "Your size sits inside it." |
| 01:00 the proof | "Your 20 thousand sits left of it." |
| 01:15 the route | "$31.6K an hour." |
| 01:29 the audit | "Reconciliation: eight basis points." |
| 01:39 validation | "A model is not a promise." |
| 01:44 the wallet | "One dead token is $5,000 of it." |
| 02:03 the stack | "No API key in the browser." |
| 02:13 tagline | "Know your exit before you enter." |
| 02:19 close | "Know your exit." |

## 3. Add the soundtrack

The soundtrack is generated from scratch by `demo/audio/build_audio.py`, so there is nothing to license and nothing to attribute. Pick one of the three paths below.

### If you are recording a voiceover (recommended)

Use the stems, because you can set the voice and the bed independently.

1. Import `preflight-demo.mp4`, `music.wav` and `sfx.wav`.
2. Put the picture on V1. Put your voice on A1 at **100%**.
3. Put `music.wav` on A2, starting at **00:00**. Set it to about **55%**. Add a 1 second fade in and a 2 second fade out.
4. Put `sfx.wav` on A3, starting at **00:00**. Set it to about **70%**. The whooshes and impacts are already timed to the cuts, so do not trim or shift the file.
5. If a whoosh fights a line, lower the SFX track, never the voice.
6. Do not loop or extend the stems. They run exactly 147.0 seconds.

The mix is deliberately quiet, about -22 LUFS with peaks near -5 dBFS, so a normal voice sits on top without clipping.

### If you are not recording a voiceover

1. Import `preflight-demo-sound.mp4` directly. The picture and the full mix are already married.
2. Do not add another music track on top. If you add narration later, lower the clip audio to about 45% while the voice speaks.

### If you recorded the voice already and want one file to duck

1. Import `preflight-demo-sound.mp4` as the picture and keep its audio.
2. Put the recorded voice on a second track.
3. Set the clip audio to about **45%** for the whole film. The music never drops out, so no beat matching is needed.

The cue sheet is in `demo/audio/cue-sheet.json` if you need to know where a sound lands. The bed is in A minor at 72 BPM and holds one tone, so it will not fight a calm read.

## 4. Captions

Do not burn captions into the picture. The film already has lower thirds, and a second text layer will cover them.

For accessibility, add the SRT on YouTube after upload:

1. Open **YouTube Studio > Subtitles**.
2. Select the video, choose **English**, and upload `preflight-demo.srt`.
3. Fix any line that YouTube flags, then publish.

If you must have captions inside Clipchamp, place them at the top of the frame, not the bottom, and use a small font. The lower third sits from 900 to 1080 pixels.

## 5. Export

1. Click **Export**.
2. Choose **1080p**.
3. Keep **30 fps**.
4. Choose the **Recommended** bitrate. Do not pick 4K; the source is 1080p.
5. Name the file `preflight-demo-final.mp4`.
6. Play the exported file start to finish before uploading. Check these three frames:
   - 00:50 shows `CLEARED` and `1.4%`.
   - 01:20 shows `Allocated $20,000 across 8 pools`.
   - 01:50 shows `$42,900` paper value and `$35,831` exit value.

## 6. Upload

1. Upload to YouTube as **Unlisted** (or Public if you prefer).
2. Title: `Preflight: know your exit before you enter`.
3. Description:

```
Preflight is a pre-trade exit-risk and position-sizing tool for Solana long-tail tokens.
Paste a mint, set a size, get one verdict: cleared, caution, or no-go.

Live app: https://try-preflight.vercel.app
Source: https://github.com/topmember-build/preflight

Market data: CoinGecko Onchain API
Route validation: Jupiter
Wallet balances: Helius
Built for the CoinGecko Long Tail: Trading & Financial Markets hackathon on Superteam Earn.
```

4. Add the SRT as English subtitles.
5. Copy the video URL into the README line that currently says `Demo video: TODO`, and into the Superteam submission.

## Do not

- Do not add zoom, pan, or transition effects. The camera moves are already in the master.
- Do not add a logo sting or an intro card. The film starts on the brand.
- Do not normalize the voice to the point of pumping. A light compressor is enough.
- Do not cover the lower third with captions or stickers.
- Do not re-encode the master before importing it. Clipchamp will do that on export.
