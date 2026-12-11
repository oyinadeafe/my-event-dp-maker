# 🎞️ Event DP Maker

Turn **any event flyer** into an "I'm attending" DP frame your guests can add their own photo to — then download and post it.

- **Works with any flyer.** Leave the photo spot as one solid colour (bright green or magenta are easiest), or upload a PNG with that area already transparent.
- **Your design stays on top.** Heads, flowers, text or anything drawn over the photo area stays layered above the guest's picture — not erased.
- **Free & private.** 100% client-side. No sign-up, no watermark, and no photo is ever uploaded anywhere — it's all processed in the browser.

## How it works

1. **Upload your flyer.**
2. **Click the photo area** on the flyer — the tool makes that colour see-through (adjust the match strength if needed). A transparent PNG is detected automatically.
3. **Style the guest page** — set a heading and pick an accent colour that matches your flyer.
4. **Export** a self-contained **guest page** (one `.html` file) and share it. Guests open it, add their photo, position it, and save.

You can also export the **transparent frame PNG** if you want to build your own thing.

## Use it

- **Hosted:** open `index.html` on GitHub Pages (see below).
- **Local:** just open `index.html` in any browser.

### Share the guest page
- **Easiest:** send the exported `*-dp.html` file to attendees (WhatsApp, email). They open it on their phone and save their DP.
- **Or host it:** drop the file on GitHub Pages / Netlify / any static host and share the link.

## Deploy to GitHub Pages

1. Push this repo to GitHub.
2. Repo **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/root`.
3. Your tool goes live at `https://<username>.github.io/my-event-dp-maker/`.

## Tech

Plain HTML/CSS/JS — no build step, no dependencies. Colour-key knockout + bounding-box photo window on `<canvas>`; the exported guest page is a single self-contained HTML file with the frame embedded.

## Licence

MIT — do whatever you like with it.
