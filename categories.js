/* ============================================================
   categories.js
   Auto-categorization engine.
   Takes the raw subject/genre strings returned by Open Library
   or Google Books and maps them onto a small, clean set of
   top-level categories using ordered keyword rules.
   Rules are user-editable and persisted in localStorage.
   ============================================================ */

const DEFAULT_CATEGORIES = [
  "Fiction", "Sci-Fi & Fantasy", "Mystery & Thriller", "Romance",
  "History", "Biography & Memoir", "Science & Nature", "Technology & Computing",
  "Business & Economics", "Self-Help & Psychology", "Philosophy & Religion",
  "Children's & YA", "Comics & Graphic Novels", "Cooking & Lifestyle",
  "Reference", "Poetry & Drama", "Uncategorized"
];

// Ordered: first matching rule wins. Each rule = { keyword, category }.
// Keywords are matched case-insensitively as substrings against the
// combined subject/genre tag string returned by the API.
const DEFAULT_RULES = [
  { keyword: "graphic novel", category: "Comics & Graphic Novels" },
  { keyword: "comic", category: "Comics & Graphic Novels" },
  { keyword: "manga", category: "Comics & Graphic Novels" },

  { keyword: "poetry", category: "Poetry & Drama" },
  { keyword: "drama", category: "Poetry & Drama" },
  { keyword: "play", category: "Poetry & Drama" },

  { keyword: "juvenile", category: "Children's & YA" },
  { keyword: "children", category: "Children's & YA" },
  { keyword: "young adult", category: "Children's & YA" },
  { keyword: "picture book", category: "Children's & YA" },

  { keyword: "cookbook", category: "Cooking & Lifestyle" },
  { keyword: "cooking", category: "Cooking & Lifestyle" },
  { keyword: "recipes", category: "Cooking & Lifestyle" },
  { keyword: "food", category: "Cooking & Lifestyle" },

  { keyword: "science fiction", category: "Sci-Fi & Fantasy" },
  { keyword: "fantasy", category: "Sci-Fi & Fantasy" },
  { keyword: "dystopia", category: "Sci-Fi & Fantasy" },

  { keyword: "detective", category: "Mystery & Thriller" },
  { keyword: "mystery", category: "Mystery & Thriller" },
  { keyword: "thriller", category: "Mystery & Thriller" },
  { keyword: "crime", category: "Mystery & Thriller" },
  { keyword: "suspense", category: "Mystery & Thriller" },

  { keyword: "romance", category: "Romance" },
  { keyword: "love stories", category: "Romance" },

  { keyword: "biography", category: "Biography & Memoir" },
  { keyword: "autobiography", category: "Biography & Memoir" },
  { keyword: "memoir", category: "Biography & Memoir" },

  { keyword: "history", category: "History" },
  { keyword: "historical", category: "History" },
  { keyword: "war", category: "History" },

  { keyword: "computer", category: "Technology & Computing" },
  { keyword: "programming", category: "Technology & Computing" },
  { keyword: "technology", category: "Technology & Computing" },
  { keyword: "artificial intelligence", category: "Technology & Computing" },
  { keyword: "engineering", category: "Technology & Computing" },

  { keyword: "business", category: "Business & Economics" },
  { keyword: "economics", category: "Business & Economics" },
  { keyword: "management", category: "Business & Economics" },
  { keyword: "finance", category: "Business & Economics" },

  { keyword: "self-help", category: "Self-Help & Psychology" },
  { keyword: "self help", category: "Self-Help & Psychology" },
  { keyword: "psychology", category: "Self-Help & Psychology" },
  { keyword: "personal growth", category: "Self-Help & Psychology" },

  { keyword: "philosophy", category: "Philosophy & Religion" },
  { keyword: "religion", category: "Philosophy & Religion" },
  { keyword: "spirituality", category: "Philosophy & Religion" },
  { keyword: "theology", category: "Philosophy & Religion" },

  { keyword: "science", category: "Science & Nature" },
  { keyword: "nature", category: "Science & Nature" },
  { keyword: "biology", category: "Science & Nature" },
  { keyword: "physics", category: "Science & Nature" },
  { keyword: "mathematics", category: "Science & Nature" },

  { keyword: "encyclopedia", category: "Reference" },
  { keyword: "dictionary", category: "Reference" },
  { keyword: "reference", category: "Reference" },
  { keyword: "handbook", category: "Reference" },

  { keyword: "fiction", category: "Fiction" } // broad catch-all, kept last
];

function loadRules() {
  try {
    const saved = localStorage.getItem("ledger_rules");
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  return DEFAULT_RULES.slice();
}

function saveRules(rules) {
  localStorage.setItem("ledger_rules", JSON.stringify(rules));
}

function loadCategories() {
  try {
    const saved = localStorage.getItem("ledger_categories");
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  return DEFAULT_CATEGORIES.slice();
}

/**
 * Decide a category from a list of raw subject strings.
 * Returns the category name (string), or "Uncategorized" if nothing matched.
 */
function categorize(subjects, rules) {
  if (!subjects || subjects.length === 0) return "Uncategorized";
  const haystack = subjects.join(" | ").toLowerCase();
  const activeRules = rules || loadRules();
  for (const rule of activeRules) {
    if (!rule.keyword) continue;
    if (haystack.includes(rule.keyword.toLowerCase())) {
      return rule.category;
    }
  }
  return "Uncategorized";
}
