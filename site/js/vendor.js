import { qs } from "./common.js";

async function init() {
  const status = document.getElementById("status");
  const slug = qs("slug");
  if (!slug) {
    status.textContent = "Choose a vendor from the directory. This page needs a ?slug= value.";
    status.classList.add("is-error");
    return;
  }
  const target = `./vendors/${encodeURIComponent(slug)}.html`;
  status.innerHTML = `This profile now lives at <a href="${target}">${target}</a>. Redirecting…`;
  window.location.replace(target);
}

init();
