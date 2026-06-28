/* ============================================================
   lookup.js
   - Barcode scanning via ZXing (camera)
   - Bibliographic lookup: Open Library + Google Books, with
     configurable order and automatic fallback
   - Normalizes both APIs into one common book record shape
   ============================================================ */

function cleanIsbn(raw) {
  return (raw || "").replace(/[^0-9Xx]/g, "").toUpperCase();
}

/* ---------- Open Library ---------- */
async function fetchOpenLibrary(isbn) {
  const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
  if (!res.ok) throw new Error("Open Library request failed");
  const data = await res.json();
  const entry = data[`ISBN:${isbn}`];
  if (!entry) return null;

  let subjects = [];
  if (Array.isArray(entry.subjects)) subjects = entry.subjects.map(s => s.name || s);

  return {
    title: entry.title || "",
    subtitle: entry.subtitle || "",
    authors: (entry.authors || []).map(a => a.name).join(", "),
    publisher: (entry.publishers || []).map(p => p.name).join(", "),
    year: entry.publish_date || "",
    pages: entry.number_of_pages || "",
    edition: "",
    series: "",
    language: (entry.languages || []).map(l => (l.key || "").replace("/languages/", "")).join(", "),
    subjects,
    coverUrl: entry.cover ? (entry.cover.large || entry.cover.medium || entry.cover.small || "") : "",
    isbn,
    source: "Open Library"
  };
}

/* ---------- Google Books ---------- */
async function fetchGoogleBooks(isbn) {
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`);
  if (!res.ok) throw new Error("Google Books request failed");
  const data = await res.json();
  if (!data.items || data.items.length === 0) return null;
  const v = data.items[0].volumeInfo || {};

  let coverUrl = "";
  if (v.imageLinks) {
    coverUrl = v.imageLinks.thumbnail || v.imageLinks.smallThumbnail || "";
    coverUrl = coverUrl.replace("http://", "https://").replace("zoom=1", "zoom=2");
  }

  return {
    title: v.title || "",
    subtitle: v.subtitle || "",
    authors: (v.authors || []).join(", "),
    publisher: v.publisher || "",
    year: (v.publishedDate || "").slice(0, 4),
    pages: v.pageCount || "",
    edition: "",
    series: v.seriesInfo ? (v.seriesInfo.bookDisplayNumber || "") : "",
    language: v.language || "",
    subjects: v.categories || [],
    coverUrl,
    isbn,
    source: "Google Books"
  };
}

/**
 * Look up an ISBN according to user's source preference, with
 * automatic fallback to the other source if the first returns nothing.
 * sourcePref: "auto" | "openlibrary" | "googlebooks" | "google-first"
 */
async function lookupIsbn(isbnRaw, sourcePref) {
  const isbn = cleanIsbn(isbnRaw);
  if (!isbn || isbn.length < 9) {
    throw new Error("That doesn't look like a valid ISBN.");
  }

  const pref = sourcePref || "auto";
  let order;
  if (pref === "openlibrary") order = [fetchOpenLibrary];
  else if (pref === "googlebooks") order = [fetchGoogleBooks];
  else if (pref === "google-first") order = [fetchGoogleBooks, fetchOpenLibrary];
  else order = [fetchOpenLibrary, fetchGoogleBooks]; // auto

  let result = null;
  let lastError = null;
  for (const fn of order) {
    try {
      result = await fn(isbn);
      if (result && result.title) break;
    } catch (e) {
      lastError = e;
    }
  }

  if (!result || !result.title) {
    if (lastError) throw lastError;
    throw new Error("No bibliographic data found for that ISBN.");
  }
  return result;
}

/* ============================================================
   Barcode scanner (ZXing) wrapper
   ============================================================ */
const BarcodeScanner = (() => {
  let codeReader = null;
  let currentDeviceId = null;
  let scanning = false;

  async function start(videoElement, onDetected, onError) {
    if (!window.ZXing) {
      onError(new Error("Barcode scanning library failed to load. Check your connection."));
      return;
    }
    codeReader = new ZXing.BrowserMultiFormatReader();
    try {
      const devices = await codeReader.listVideoInputDevices();
      if (!devices || devices.length === 0) {
        onError(new Error("No camera found on this device."));
        return;
      }
      // Prefer a back/rear camera if labeled as such
      const back = devices.find(d => /back|rear|environment/i.test(d.label));
      currentDeviceId = (back || devices[devices.length - 1]).deviceId;

      scanning = true;
      codeReader.decodeFromVideoDevice(currentDeviceId, videoElement, (result, err) => {
        if (!scanning) return;
        if (result) {
          onDetected(result.getText());
        }
        // NotFoundException fires continuously while scanning with no match; ignore it.
      });
    } catch (e) {
      onError(e);
    }
  }

  function stop() {
    scanning = false;
    if (codeReader) {
      try { codeReader.reset(); } catch (e) {}
      codeReader = null;
    }
  }

  return { start, stop };
})();
