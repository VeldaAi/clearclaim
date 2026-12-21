import { escapeHtml, loadJson } from "./common.js";

const FAVORITES_KEY = "clearclaim.denialFavorites";

const state = {
  codes: [],
  categories: [],
  fuse: null,
  query: "",
  category: "",
  favoritesOnly: false,
};

function favorites() {
  try {
    return JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveFavorites(ids) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
}

function toggleFavorite(id) {
  const current = new Set(favorites());
  if (current.has(id)) current.delete(id);
  else current.add(id);
  saveFavorites([...current]);
}

function categoryLabel(id) {
  return state.categories.find((item) => item.id === id)?.label ?? id;
}

function filtered() {
  let rows = state.codes;
  if (state.category) rows = rows.filter((item) => item.category === state.category);
  if (state.favoritesOnly) {
    const saved = new Set(favorites());
    rows = rows.filter((item) => saved.has(item.id));
  }
  if (state.query && state.fuse) {
    const hits = new Set(state.fuse.search(state.query).map((hit) => hit.item.id));
    rows = rows.filter((item) => hits.has(item.id));
  }
  return rows;
}

function render() {
  const list = document.getElementById("code-list");
  const count = document.getElementById("result-count");
  const rows = filtered();
  const saved = new Set(favorites());
  count.textContent = `${rows.length} code${rows.length === 1 ? "" : "s"}`;
  if (!rows.length) {
    list.innerHTML = `<p class="empty">No denial codes match those filters.</p>`;
    return;
  }
  list.innerHTML = rows
    .map(
      (item) => `<article class="note-card">
        <div class="card-top">
          <h2><a href="./${escapeHtml(item.id)}.html">${escapeHtml(item.code)}</a></h2>
          <button class="button button-ghost" type="button" data-fav="${escapeHtml(item.id)}">${
            saved.has(item.id) ? "Saved" : "Save code"
          }</button>
        </div>
        <p class="muted">${escapeHtml(categoryLabel(item.category))}</p>
        <p>${escapeHtml(item.plain_english)}</p>
        <p>${escapeHtml(item.bh_context)}</p>
      </article>`
    )
    .join("");
}

async function init() {
  const status = document.getElementById("status");
  try {
    const payload = await loadJson("../../data/denial-codes.json");
    state.codes = payload.codes ?? [];
    state.categories = payload.categories ?? [];
    const select = document.getElementById("filter-category");
    for (const category of state.categories) {
      const option = document.createElement("option");
      option.value = category.id;
      option.textContent = category.label;
      select.append(option);
    }
    if (window.Fuse) {
      state.fuse = new window.Fuse(state.codes, {
        keys: ["code", "plain_english", "bh_context", "category"],
        threshold: 0.35,
      });
    }
    render();
    status.hidden = true;
  } catch (error) {
    status.textContent = "Could not load denial-code data.";
    status.classList.add("is-error");
    console.error(error);
  }
}

document.getElementById("search")?.addEventListener("input", (event) => {
  state.query = event.target.value.trim();
  render();
});
document.getElementById("filter-category")?.addEventListener("change", (event) => {
  state.category = event.target.value;
  render();
});
document.getElementById("filter-favorites")?.addEventListener("change", (event) => {
  state.favoritesOnly = event.target.checked;
  render();
});
document.getElementById("code-list")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-fav]");
  if (!button) return;
  toggleFavorite(button.getAttribute("data-fav"));
  render();
});

init();
