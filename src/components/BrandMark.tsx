import Svg, { Polygon, Rect } from "react-native-svg";

import { colors } from "../theme";

/** Native rendering of the RepoHive geometric honeycomb BrandMark. */
export function BrandMark({ size = 96, inverted = false }: { size?: number; inverted?: boolean }) {
  const bg = inverted ? colors.paper : colors.obsidian;
  const stroke = inverted ? colors.obsidian : colors.paper;
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none" accessibilityLabel="RepoHive">
      <Rect width={32} height={32} rx={7} fill={bg} />
      <Polygon
        points="16,5.5 21.2,8.5 21.2,14.5 16,17.5 10.8,14.5 10.8,8.5"
        stroke={stroke}
        strokeWidth={1.6}
        fill="none"
      />
      <Polygon
        points="10.8,14.5 16,17.5 16,23.5 10.8,26.5 5.6,23.5 5.6,17.5"
        stroke={stroke}
        strokeWidth={1.6}
        fill="none"
      />
      <Polygon
        points="21.2,14.5 26.4,17.5 26.4,23.5 21.2,26.5 16,23.5 16,17.5"
        stroke={stroke}
        strokeWidth={1.6}
        fill="none"
      />
      <Polygon points="16,13.3 18.8,14.9 18.8,18.1 16,19.7 13.2,18.1 13.2,14.9" fill={colors.accent} />
    </Svg>
  );
}
