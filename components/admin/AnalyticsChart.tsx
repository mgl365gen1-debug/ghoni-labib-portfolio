import type { DailyVisits } from "@/lib/admin/analytics";

// Grafik batang SVG sederhana dari data nyata. Tidak memakai pustaka tambahan.
export function AnalyticsChart({ data }: { data: DailyVisits[] }) {
  const width = 640;
  const height = 180;
  const pad = 24;
  const max = Math.max(1, ...data.map((d) => d.visits));
  const barW = (width - pad * 2) / Math.max(1, data.length);

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Grafik kunjungan 30 hari. Puncak ${max} kunjungan dalam sehari.`} className="chart-svg">
        <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} className="chart-axis" />
        {data.map((d, i) => {
          const h = ((height - pad * 2) * d.visits) / max;
          const x = pad + i * barW + barW * 0.15;
          return (
            <rect key={d.day} x={x} y={height - pad - h} width={barW * 0.7} height={Math.max(h, 0)} className="chart-bar">
              <title>{`${d.day}: ${d.visits} kunjungan`}</title>
            </rect>
          );
        })}
      </svg>
      <figcaption className="field-hint">
        {data[0]?.day} – {data[data.length - 1]?.day}
      </figcaption>
    </figure>
  );
}
