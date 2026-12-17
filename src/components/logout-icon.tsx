import Svg, { Path } from "react-native-svg";

/** Porta com seta saindo, no traço dos demais ícones do cabeçalho. */
export function LogoutIcon({ size, color }: { size: number; color: string }) {
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" {...stroke} />
      <Path d="M16 17l5-5-5-5M21 12H9" {...stroke} />
    </Svg>
  );
}
