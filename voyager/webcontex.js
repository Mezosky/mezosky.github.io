(() => {
  const path = document.querySelector("#webcontex .ctx-path");
  if (!path) return;
  const terms = path.textContent.trim().split(" → ");
  path.replaceChildren(
    ...terms.map((term, index) => {
      const node = document.createElement("span");
      node.textContent = index ? "\u00a0→ " + term : term;
      node.style.setProperty("--term-delay", index * 80 + "ms");
      return node;
    })
  );
})();
