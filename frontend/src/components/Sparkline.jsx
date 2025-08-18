import React, { useMemo } from "react";

/**
 * Minimaler SVG-Sparkline ohne externe Libs.
 * values: number[]
 */
export default function Sparkline({ values = [], width = 120, height = 28, title }) {
  const path = useMemo(() => {
    if (!values || values.length === 0) return "";
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const dx = width / (values.length - 1 || 1);
    const scaleY = (v) => {
      // invertierte Y-Achse: höhere Werte oben
      if (max === min) return height / 2;
      return height - ((v - min) / (max - min)) * height;
    };
    return values
      .map((v, i) => `${i === 0 ? "M" : "L"} ${i * dx},${scaleY(v)}`)
      .join(" ");
  }, [values, width, height]);

  // Optionale Fläche unter der Linie (leicht)
  const area = useMemo(() => {
    if (!values || values.length === 0) return "";
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const dx = width / (values.length - 1 || 1);
    const scaleY = (v) => {
      if (max === min) return height / 2;
      return height - ((v - min) / (max - min)) * height;
    };
    const top = values.map((v, i) => `${i === 0 ? "M" : "L"} ${i * dx},${scaleY(v)}`).join(" ");
    return `${top} L ${width},${height} L 0,${height} Z`;
  }, [values, width, height]);

  return (
    <svg width={width} height={height} role="img" aria-label={title || "Sparkline"}>
      <title>{title || "Sparkline"}</title>
      {/* leicht transparente Fläche */}
      <path d={area} fill="currentColor" opacity="0.15" />
      {/* Linie */}
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
