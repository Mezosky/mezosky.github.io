(() => {
  "use strict";
  const map = document.querySelector("#route-map");
  const { rows, blocks, inclusion, enrichment, stable } = JSON.parse(map.querySelector("#route-data").textContent);
  const panels = [...map.querySelectorAll("table")];
  const detail = map.querySelector("#route-detail");
  const values = detail.querySelectorAll("dd");
  const labels = ["ImageNet", "iNaturalist", "Places", "SUN", "DTD"];
  const compact = ["ID", "iNat.", "Places", "SUN", "DTD"];
  const palettes = [
    ["#f2f7fc", "#d8e8f6", "#b7d6e9", "#8ebfda", "#5b9ec6", "#3584b7", "#1c66a6", "#0a498b", "#082e60"],
    ["#073264", "#256ba7", "#6aaecf", "#c4ddeb", "#f8f7f5", "#fbd3b8", "#e78868", "#b9323e", "#720221"],
  ];
  function paint(button, colors, fraction) {
    const x = Math.max(0, Math.min(1, fraction)) * (colors.length - 1);
    const pos = Math.min(Math.floor(x), colors.length - 2);
    const rgb = [1, 3, 5].map((i) => {
      const channel = (j) => parseInt(colors[j].slice(i, i + 2), 16);
      return Math.round(channel(pos) + (x - pos) * (channel(pos + 1) - channel(pos)));
    });
    const [r, g, b] = rgb.map((v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    button.style.backgroundColor = "rgb(" + rgb.join(",") + ")";
    button.style.color = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000" : "#fff";
  }
  function signed(v, digits) {
    const number = Math.abs(v).toFixed(digits);
    return (Number(number) === 0 ? "" : v > 0 ? "+" : "−") + number;
  }
  let active;
  function select(row, col) {
    if (active && active.row === row && active.col === col) return;
    for (const table of panels) {
      function update(y, x, on) {
        const tr = table.tBodies[0].rows[y];
        const b = tr.cells[x + 1].firstChild;
        b.tabIndex = on ? 0 : -1;
        b.setAttribute("aria-pressed", String(on));
        tr.cells[0].classList.toggle("current", on);
        table.tHead.rows[0].cells[x + 1].classList.toggle("current", on);
      }
      if (active) update(active.row, active.col, false);
      update(row, col, true);
    }
    active = { row, col };
    const rate = inclusion[row][col],
      diff = enrichment[row][col];
    detail.querySelector("strong").textContent = labels[row] + " · Layer " + blocks[col];
    values[0].textContent = rate.toFixed(2) + "%";
    values[1].textContent = (rate - diff).toFixed(2) + "%";
    values[2].textContent = signed(diff, 2) + " pp";
    values[2].style.color = diff >= 0 ? "#9d2930" : "#0c518a";
  }
  function header(tr, scope, label) {
    const cell = document.createElement("th");
    cell.scope = scope;
    cell.textContent = label;
    tr.appendChild(cell);
    return cell;
  }
  panels.forEach((table, panel) => {
    const colors = palettes[panel];
    table.parentElement.querySelector(".route-scale").style.backgroundImage = "linear-gradient(to right," + colors.join(",") + ")";
    const tr = table.createTHead().insertRow();
    header(tr, "col", "Layer");
    for (const n of blocks) header(tr, "col", n);
    const body = table.createTBody();
    rows.forEach((name, row) => {
      const line = body.insertRow();
      const label = header(line, "row", labels[row]);
      label.setAttribute("aria-label", name);
      label.dataset.short = compact[row];
      blocks.forEach((layer, col) => {
        const button = document.createElement("button");
        button.type = "button";
        button.tabIndex = -1;
        button.setAttribute("aria-pressed", "false");
        const v = (panel ? enrichment : inclusion)[row][col];
        const consistent = panel && stable[row].includes(layer);
        if (consistent) button.classList.add("stable");
        const suffix = panel ? " percentage points" : "% selected";
        button.setAttribute(
          "aria-label",
          name +
            ", layer " +
            layer +
            ", " +
            (panel ? signed(v, 2) : v.toFixed(2)) +
            suffix +
            (consistent ? ", above average for all five routers" : "")
        );
        button.textContent = panel ? signed(v, 0) : v.toFixed(0);
        paint(button, colors, panel ? (v + 32) / 64 : v / 70);
        button.style.setProperty("--lag", col * 26 + row * 18 + "ms");
        button.addEventListener("pointerenter", (e) => {
          if (e.pointerType === "mouse") select(row, col);
        });
        for (const event of ["focus", "click"]) button.addEventListener(event, () => select(row, col));
        button.addEventListener("keydown", (event) => {
          let x = col,
            y = row;
          switch (event.key) {
            case "ArrowLeft":
              x--;
              break;
            case "ArrowRight":
              x++;
              break;
            case "ArrowUp":
              y--;
              break;
            case "ArrowDown":
              y++;
              break;
            case "Home":
              x = 0;
              break;
            case "End":
              x = blocks.length - 1;
              break;
            default:
              return;
          }
          event.preventDefault();
          if (x >= 0 && x < blocks.length && y >= 0 && y < rows.length) body.rows[y].cells[x + 1].firstChild.focus();
        });
        line.insertCell().appendChild(button);
      });
    });
  });
  select(1, 0);
  map.dataset.ready = "true";
  map.hidden = document.querySelector(".route-help").hidden = false;
  document.querySelector(".evidence-frame").hidden = true;
  if ("IntersectionObserver" in window) {
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          target.classList.add("plotted");
          reveal.unobserve(target);
        }
      },
      { threshold: 0.18 }
    );
    panels.forEach((table) => reveal.observe(table));
  }
})();
