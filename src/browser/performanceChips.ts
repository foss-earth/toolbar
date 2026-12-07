import { PERFORMANCE_METRIC_DEFINITIONS, type PerformanceMetricId, type ToolbarPerformanceSnapshot } from "../performance.js";

/** One polygon, the mark for a mesh: a single drawn surface. */
function polygonIcon(document: Document): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "perf-chip__icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("d", "M12 3.5 20 9.1 17 20H7L4 9.1Z");
  svg.append(path);
  return svg;
}

const valueNodes = new WeakMap<HTMLElement, HTMLElement>();
const lastValues = new WeakMap<HTMLElement, string>();

export function renderPerformanceChips(
  element: HTMLElement,
  snapshot: ToolbarPerformanceSnapshot,
  visibleMetrics: ReadonlySet<PerformanceMetricId>,
  document: Document = element.ownerDocument,
): void {
  const existing = new Map<string | undefined, HTMLElement>();
  for (let child = element.firstElementChild as HTMLElement | null; child; child = child.nextElementSibling as HTMLElement | null) {
    existing.set(child.dataset.perfMetric, child);
  }
  const chips: HTMLElement[] = [];
  for (let i = 0; i < PERFORMANCE_METRIC_DEFINITIONS.length; i++) {
    const metric = PERFORMANCE_METRIC_DEFINITIONS[i];
    if (!visibleMetrics.has(metric.id)) continue;
    const value = metric.format(snapshot);
    if (value === null) continue;

    let chip = existing.get(metric.id);
    if (!chip) {
      chip = document.createElement("span");
      chip.className = `hud-chip perf-chip${metric.id === "fps" ? " perf-chip--fps" : ""}`;
      chip.dataset.perfMetric = metric.id;
      chip.title = metric.tooltip;
    } else {
      const nextClass = `hud-chip perf-chip${metric.id === "fps" ? " perf-chip--fps" : ""}`;
      if (chip.className !== nextClass) chip.className = nextClass;
      if (chip.dataset.perfMetric !== metric.id) chip.dataset.perfMetric = metric.id;
      if (chip.title !== metric.tooltip) chip.title = metric.tooltip;
    }
    if (lastValues.get(chip) !== value) {
      lastValues.set(chip, value);
      chip.setAttribute("aria-label", `${metric.settingsLabel}: ${value}`);
      if (metric.id === "fps") {
        let number = valueNodes.get(chip) ?? chip.querySelector<HTMLElement>(".perf-chip__value") ?? undefined;
        if (!number) {
          number = document.createElement("span");
          number.className = "perf-chip__value";
          const unit = document.createElement("span");
          unit.className = "perf-chip__unit";
          unit.textContent = "fps";
          chip.append(number, unit);
        }
        valueNodes.set(chip, number);
        if (number.textContent !== value) number.textContent = value;
      } else if (metric.mark === "polygon") {
        let number = valueNodes.get(chip) ?? chip.querySelector<HTMLElement>(".perf-chip__value") ?? undefined;
        if (!number) {
          number = document.createElement("span");
          number.className = "perf-chip__value";
          chip.replaceChildren(polygonIcon(document), number);
        }
        valueNodes.set(chip, number);
        if (number.textContent !== value) number.textContent = value;
      } else if (chip.textContent !== value) {
        chip.textContent = value;
      }
    }
    chips.push(chip);
  }

  // Keep retained chips mounted so CSS animations are not restarted each frame.
  if (existing.size !== chips.length) {
    const retained = new Set(chips);
    for (const child of existing.values()) {
      if (!retained.has(child)) child.remove();
    }
  } else {
    for (let i = 0; i < chips.length; i++) {
      if (!existing.has(chips[i].dataset.perfMetric)) {
        const retained = new Set(chips);
        for (const child of existing.values()) {
          if (!retained.has(child)) child.remove();
        }
        break;
      }
    }
  }
  let cursor = element.firstChild;
  for (let i = 0; i < chips.length; i++) {
    const chip = chips[i];
    if (chip === cursor) cursor = cursor.nextSibling;
    else element.insertBefore(chip, cursor);
  }
}
