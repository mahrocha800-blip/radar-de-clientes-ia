import { ImageResponse } from "next/og";

// Ícone do RADAR gerado por código (círculos de radar neon sobre
// azul-marinho), para existir no deploy sem depender de arquivo binário.
export function radarIcon(size: number) {
  const ring = (frac: number, opacity: number) => (
    <div
      style={{
        position: "absolute",
        width: size * frac * 2,
        height: size * frac * 2,
        borderRadius: "50%",
        border: `${Math.max(2, size / 64)}px solid rgba(34,211,238,${opacity})`,
        left: size / 2 - size * frac,
        top: size / 2 - size * frac,
      }}
    />
  );
  const dot = (x: number, y: number, r: number, color = "#22d3ee") => (
    <div
      style={{
        position: "absolute",
        width: r * 2,
        height: r * 2,
        borderRadius: "50%",
        background: color,
        left: x - r,
        top: y - r,
      }}
    />
  );
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, background: "#020617", position: "relative", display: "flex" }}>
        {ring(0.46, 0.35)}
        {ring(0.34, 0.55)}
        {ring(0.22, 0.8)}
        {dot(size * 0.74, size * 0.28, Math.max(4, size / 32))}
        {dot(size * 0.66, size * 0.62, Math.max(4, size / 32))}
        {dot(size * 0.3, size * 0.72, Math.max(4, size / 32))}
        {dot(size / 2, size / 2, Math.max(5, size / 28), "#e0f2fe")}
      </div>
    ),
    { width: size, height: size }
  );
}
