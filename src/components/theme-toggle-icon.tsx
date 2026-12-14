import Svg, { Circle, Path } from "react-native-svg";

/** Sol (ir para o tema claro) ou lua (ir para o tema escuro), no traço dos demais ícones do cabeçalho. */
export function ThemeToggleIcon({ name, size, color }: { name: "sun" | "moon"; size: number; color: string }) {
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === "sun" ? (
        <>
          <Circle cx={12} cy={12} r={4} {...stroke} />
          <Path
            d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
            {...stroke}
          />
        </>
      ) : (
        <Path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" {...stroke} />
      )}
    </Svg>
  );
}
