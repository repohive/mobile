import Svg, { G, Polygon } from "react-native-svg";

import { colors } from "../theme";

const FACETS = [
  "20.43,9.36 23.96,15.49 29.86,15.49 29.86,8.00 23.37,4.26",
  "16.00,0.00 9.52,3.74 12.46,8.85 19.54,8.85 22.48,3.74",
  "8.63,4.26 2.14,8.00 2.14,15.49 8.04,15.49 11.57,9.36",
  "2.14,16.51 2.14,24.00 8.63,27.74 11.57,22.64 8.04,16.51",
  "9.52,28.26 16.00,32.00 22.48,28.26 19.54,23.15 12.46,23.15",
  "23.37,27.74 29.86,24.00 29.86,16.51 23.96,16.51 20.43,22.64",
];
const CORE = "23.04,16.00 19.52,9.90 12.48,9.90 8.96,16.00 12.48,22.10 19.52,22.10";

/** Native rendering of the RepoHive 7-facet geometric BrandMark. */
export function BrandMark({ size = 96, inverted = false }: { size?: number; inverted?: boolean }) {
  const facet = inverted ? colors.paper : colors.obsidian;
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none" accessibilityLabel="RepoHive">
      <G fill={facet}>
        {FACETS.map((points) => (
          <Polygon key={points} points={points} />
        ))}
      </G>
      <Polygon points={CORE} fill={colors.accent} />
    </Svg>
  );
}
