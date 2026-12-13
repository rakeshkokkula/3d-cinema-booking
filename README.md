# Salaar 70MM, Jagtial: sit in your seat before you book it

**Live:** https://rakeshkokkula.github.io/3d-cinema-booking/

Fan-made demo. The theatre is fictional and not affiliated with Hombale Films or the film Salaar.

A 3D Telugu single-screen theatre booking page. Pick a show, click a section, pick seats,
and the camera flies into your seat so you see the real view of the screen, heads of the
audience in front included. "Upgrade & fly in" moves you to a Box recliner.

Everything is made in code (Vite + Three.js): the hall, curtains, projector beam with dust,
starry ceiling, the made-up "Pralayam" trailer on the screen (canvas), sounds (Web Audio)
and paper confetti with a first-day-first-show whistle when you book.
The theatre and the movie are fictional.

- Sections: Second Class (A–E) ₹110, First Class (F–N) ₹150, Balcony (P–U) ₹175, Box recliners ₹350
- Shows: Morning 11:00, Matinee 2:30, First Show 6:30, Second Show 9:45; occupancy changes per date/show
- Seat rating in seat view ("Mundu row: medaki noppi guarantee", "Perfect seat!")

## Playing a YouTube clip on the screen

The **▶ Salaar interval** button plays 7:19–9:14.9 of Hombale Films' official upload
"Salaar - Epic Interval Scene [Telugu]" (`7zEqrXp83e0`) on the theatre screen. It is an embed:
the clip streams from YouTube through YouTube's own player and is **not** part of this repo
or its MIT license. A "Now playing" line credits the channel.

Our own Pralayam trailer is the default and the backup: if YouTube can't load, errors, or
doesn't start within ~9 s, the screen falls back to it on its own.

Any other video: `?yt=VIDEO_ID&start=SECONDS&end=SECONDS&fit=1.1` (`fit` zooms the player until the picture fills the screen). Use official uploads with
embedding allowed. Screen-recording the embed for an Instagram reel puts the film footage in
the reel, so keep reels on the Pralayam trailer.

How it works: the YouTube iframe is placed in 3D behind the screen with CSS3DRenderer, and the
WebGL screen turns into a transparent hole, so audience heads still draw over the video.

```
npm install
npm run dev     # or: launch config "cinema" on port 5196
npm run build   # set BASE_PATH=/<repo>/ for GitHub Pages
```

Reel capture hooks: `window.__theatre.overview()`, `.section('first')`, `.select('J14')`,
`.seat('K15')` (flies in), `.upgrade()`, `.book()`, `.show(0..3)`, `.play()` / `.stopVideo()` (YouTube clip).

## License

MIT for this project's code (see LICENSE). YouTube video shown on the screen belongs to its owners and is streamed by YouTube's player, not included here.
