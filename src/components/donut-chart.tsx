import Svg, { Circle, G } from "react-native-svg";

type Segment = { key: string; value: number; color: string };

/** Gráfico de rosca: cada fatia é proporcional ao seu valor. Sem dados, mostra só o anel de fundo. */
export function DonutChart({
  segments,
  size,
  strokeWidth,
  trackColor,
  accessibilityLabel,
}: {
  segments: Segment[];
  size: number;
  strokeWidth: number;
  trackColor: string;
  accessibilityLabel: string;
}) {
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const visible = segments.filter((segment) => segment.value > 0);
  const total = sum(visible);

  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      accessibilityLabel={accessibilityLabel}
    >
      <Circle cx={center} cy={center} r={radius} stroke={trackColor} strokeWidth={strokeWidth} fill="none" />
      {/* Começa no topo do círculo em vez da direita. */}
      <G transform={`rotate(-90 ${center} ${center})`}>
        {visible.map((segment, index) => {
          const length = (segment.value / total) * circumference;
          const start = (sum(visible.slice(0, index)) / total) * circumference;
          return (
            <Circle
              key={segment.key}
              cx={center}
              cy={center}
              r={radius}
              stroke={segment.color}
              strokeWidth={strokeWidth}
              strokeDasharray={[length, circumference - length]}
              strokeDashoffset={-start}
              fill="none"
            />
          );
        })}
      </G>
    </Svg>
  );
}

function sum(segments: Segment[]): number {
  return segments.reduce((acc, segment) => acc + segment.value, 0);
}
