// Inline SVG bar charts for the PDF reports. Horizontal bars, one row per category, the exact
// printed value next to every bar, an x axis with its unit, and a legend when there are several
// series. Values come in already parsed from the post's tables (server/reports/report-data.js).

const BRAND = { ink: "#07101f", blue: "#0044ff", muted: "#6b7280", grid: "#e5e7eb" };
const SERIES_COLORS = ["#0044ff", "#07101f", "#00a676"];

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Splits a label into lines of at most `max` characters, on spaces. */
function wrap(text, max) {
  const lines = [];
  let line = "";
  for (const word of String(text).split(/\s+/)) {
    if (line && (line + " " + word).length > max) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

/** Round axis maximum and tick step (1, 2, 2.5 or 5 x 10^k) for about 5 ticks. */
function niceScale(max) {
  if (!(max > 0)) return { top: 1, step: 0.2 };
  const raw = max / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  return { top: Math.ceil(max / step) * step, step };
}

function tickText(value, unit) {
  const rounded = Math.round(value * 1000) / 1000;
  const number = rounded.toLocaleString("en-US");
  if (unit === "%") return `${number}%`;
  if (unit === "$") return `$${number}`;
  return number;
}

/**
 * @param {{
 *   title: string,
 *   axis: string,
 *   category: string,
 *   unit?: string,
 *   series: string[],
 *   rows: Array<{ label: string, values: Array<{ value: number, text: string }> }>,
 * }} chart
 */
function renderBarChart(chart) {
  const width = 680;
  const labelWidth = 200;
  const valueSpace = 200;
  const plotLeft = labelWidth + 12;
  const plotWidth = width - plotLeft - valueSpace;
  const multi = chart.series.length > 1;
  const barHeight = multi ? 14 : 18;
  const barGap = 3;
  const rowPad = 10;
  const legendHeight = multi ? chart.series.length * 16 + 6 : 0;
  const top = 22 + legendHeight;
  const max = Math.max(...chart.rows.flatMap((row) => row.values.map((item) => item.value)));
  const { top: axisMax, step } = niceScale(max);
  const x = (value) => plotLeft + (value / axisMax) * plotWidth;

  let y = top;
  const parts = [];
  for (const row of chart.rows) {
    const lines = wrap(row.label, 30);
    const barsHeight = row.values.length * barHeight + (row.values.length - 1) * barGap;
    const rowHeight = Math.max(barsHeight, lines.length * 13) + rowPad * 2;
    const labelTop = y + rowHeight / 2 - (lines.length * 13) / 2 + 10;
    parts.push(
      `<text x="${labelWidth}" y="${labelTop}" text-anchor="end" font-size="11" fill="${BRAND.ink}">${lines
        .map((line, index) => `<tspan x="${labelWidth}" dy="${index === 0 ? 0 : 13}">${esc(line)}</tspan>`)
        .join("")}</text>`
    );
    let barY = y + (rowHeight - barsHeight) / 2;
    row.values.forEach((item, index) => {
      const barWidth = Math.max(1, x(item.value) - plotLeft);
      const color = SERIES_COLORS[index % SERIES_COLORS.length];
      parts.push(`<rect x="${plotLeft}" y="${barY.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight}" fill="${color}" />`);
      parts.push(
        `<text x="${(plotLeft + barWidth + 6).toFixed(1)}" y="${(barY + barHeight / 2 + 4).toFixed(1)}" font-size="10.5" fill="${BRAND.ink}">${esc(item.text)}</text>`
      );
      barY += barHeight + barGap;
    });
    y += rowHeight;
  }
  const plotBottom = y + 4;

  const grid = [];
  for (let tick = 0; tick <= axisMax + step / 1000; tick += step) {
    const tx = x(tick).toFixed(1);
    grid.push(`<line x1="${tx}" y1="${top - 6}" x2="${tx}" y2="${plotBottom}" stroke="${BRAND.grid}" stroke-width="1" />`);
    grid.push(`<text x="${tx}" y="${plotBottom + 14}" text-anchor="middle" font-size="10" fill="${BRAND.muted}">${esc(tickText(tick, chart.unit))}</text>`);
  }
  const axisLine = `<line x1="${plotLeft}" y1="${top - 6}" x2="${plotLeft}" y2="${plotBottom}" stroke="${BRAND.ink}" stroke-width="1" />`;
  const xLabel = `<text x="${(plotLeft + plotWidth / 2).toFixed(1)}" y="${plotBottom + 32}" text-anchor="middle" font-size="11" font-weight="600" fill="${BRAND.ink}">${esc(chart.axis)}</text>`;
  const yLabel = `<text x="${labelWidth}" y="14" text-anchor="end" font-size="11" font-weight="600" fill="${BRAND.ink}">${esc(chart.category)}</text>`;
  const legend = multi
    ? `<g>${chart.series
        .map((name, index) => {
          const ly = 22 + index * 16;
          return `<rect x="${plotLeft}" y="${ly}" width="10" height="10" fill="${SERIES_COLORS[index % SERIES_COLORS.length]}" /><text x="${plotLeft + 14}" y="${ly + 9}" font-size="10.5" fill="${BRAND.ink}">${esc(name)}</text>`;
        })
        .join("")}</g>`
    : "";
  const height = Math.ceil(plotBottom + 42);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(chart.title)}" font-family="Helvetica, Arial, sans-serif">
<title>${esc(chart.title)}</title>
${grid.join("\n")}
${axisLine}
${yLabel}
${legend}
${parts.join("\n")}
${xLabel}
</svg>`;
}

module.exports = { renderBarChart, niceScale, wrap, BRAND };
