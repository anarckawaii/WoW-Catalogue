# Ledger — Book Cataloguer (PWA)

A phone-friendly web app that scans a book's barcode (ISBN), looks up its
bibliographic data + cover from Open Library / Google Books, **auto-assigns
a genre category**, and adds it to an on-device catalogue you can export to
Excel or share as a file at any time.

## Run it on your phone (2 minutes)

This is a set of static files — it needs to be served over **https** (or
`localhost`) for the camera to work; phones won't allow camera access on
plain `file://` or `http://`.

**Easiest option — GitHub Pages (free, no install):**
1. Create a new GitHub repo, upload all files in this folder (`index.html`,
   `app.js`, `lookup.js`, `categories.js`, `manifest.json`, `sw.js`,
   `icon-192.png`, `icon-512.png`).
2. Settings → Pages → set source to the `main` branch root. You'll get a
   URL like `https://yourname.github.io/ledger/`.
3. Open that URL on your phone in Chrome.
4. Tap the browser menu → **"Add to Home screen"** / **"Install app"**.
   It now opens full-screen with its own icon, like a native app.

**Other options:** Netlify Drop (drag-and-drop the folder, instant https
URL), Vercel, or any static host / your own server with https.

## Using it

- **Scan barcode**: opens your camera, finds the ISBN barcode automatically.
- **Manual entry**: type the ISBN if a barcode is damaged or missing.
- Once found, the book is **automatically categorized** (Fiction, Sci-Fi &
  Fantasy, History, etc.) from its subject tags and dropped straight into
  your catalogue — no extra taps needed.
- Tap any entry to **edit** every field (including fixing a mis-guessed
  category, adding shelf location, condition, lending notes...).
- Toggle **Flat / By category** to view your shelf either as one list or
  grouped into category sections.
- **Export .xlsx** downloads a spreadsheet (with a bonus "By Category"
  summary sheet). **Share** sends the same file via your phone's share
  sheet (e.g. straight to email, Drive, WhatsApp).

## Customization (⚙️ icon, top right)

- **Appearance**: light / dark / sepia.
- **Bibliographic source**: choose lookup order, or lock to one source.
- **Columns**: pick exactly which fields show in the table and the Excel
  export, in any combination.
- **Auto-categorization rules**: the keyword → category mapping is fully
  editable. Add, remove, or reorder rules (first match wins), or repoint
  any keyword to a different category.

## Notes

- All your data is stored only on your device (`localStorage`) — nothing is
  sent anywhere except the public, free Open Library / Google Books APIs
  used for the lookup itself.
- Works offline for browsing/editing your existing catalogue once loaded;
  new lookups need an internet connection.
- Source is plain HTML/CSS/JS (no build step) — open any file and edit
  directly if you want to go further than the in-app settings allow.
