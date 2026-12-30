// Runs before anything is drawn. The intro only plays on the first visit, and never if animations are turned off
document.documentElement.classList.add("js");
try {
  const asked = new URLSearchParams(location.search).has("opening");
  if (asked || (!localStorage.getItem("ruina-opening") && !matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    document.documentElement.classList.add("opening");
  }
} catch { /* Without storage it would play on every visit, so skip it */ }
