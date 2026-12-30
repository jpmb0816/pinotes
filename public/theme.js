// Apply the saved appearance before the first paint, including on sign-in.
const themeKey = "pinotes.theme";
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
function preferredTheme() {
  try {
    const saved = localStorage.getItem(themeKey);
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return systemTheme.matches ? "dark" : "light";
}
document.documentElement.dataset.theme = preferredTheme();
