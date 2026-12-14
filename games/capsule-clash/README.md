# Capsule Clash

A 3D 1v1 lane battle game in one file: `index.html`.

## Play on your computer

Bot mode works if you just double-click `index.html`, but some browsers block parts of a page opened that way. Running a tiny local server is more reliable:

```
cd capsule_clash
python3 -m http.server 8791
```

Then open http://localhost:8791

## Play with friends

Friend matches need the game on a real web address. The easiest free option is GitHub Pages:

1. Create a new public repository on GitHub and upload `index.html`.
2. In the repository, go to Settings → Pages, set the source to the `main` branch, and save.
3. After a minute your game is live at `https://<your-username>.github.io/<repo-name>/`.
4. Open it, choose **Play with a friend → Create a room**, and send your friend the code or the invite link.

Online play uses PeerJS (WebRTC) with its free public matchmaking server. The host's browser runs the match.

## Controls

WASD move · mouse aim · LMB basic attack · RMB special · Q / E / F abilities · R ultimate · Space jump · Shift sprint · B recall · P shop · 1 item active · G emote · Enter chat · Tab scoreboard · Esc menu · mouse wheel zoom · middle-drag rotate camera
