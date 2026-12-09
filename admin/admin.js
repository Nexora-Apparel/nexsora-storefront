const links = [...document.querySelectorAll("[data-view]")];
const views = [...document.querySelectorAll(".view")];
const title = document.querySelector("#page-title");
const titles = { overview: "Store overview", products: "Products", reviews: "Reviews & ratings", messages: "Customer messages", trust: "Trust centre", settings: "Store settings" };
function showView(name) {
  if (!titles[name]) return;
  views.forEach((view) => view.classList.toggle("active", view.id === `view-${name}`));
  links.forEach((link) => link.classList.toggle("active", link.dataset.view === name));
  title.textContent = titles[name];
}
links.forEach((link) => link.addEventListener("click", (event) => {
  event.preventDefault();
  const name = link.dataset.view;
  history.replaceState({}, "", `#${name}`);
  showView(name);
}));
document.querySelectorAll("[data-go]").forEach((button) => button.addEventListener("click", () => {
  const name = button.dataset.go;
  history.replaceState({}, "", `#${name}`);
  showView(name);
}));
showView(location.hash.slice(1) || "overview");
