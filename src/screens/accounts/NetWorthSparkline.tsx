import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Polygon, Polyline } from 'react-native-svg';
import { colors } from '../../theme/colors';

const W = 160;
const H = 56;
const PAD = 4;

export const NetWorthSparkline = memo(function NetWorthSparkline({
  values,
}: {
  values: number[];
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const pts = values.map((v, i) => {
    const x = PAD + (i / (values.length - 1)) * (W - 2 * PAD);
    const y = H - PAD - ((v - min) / span) * (H - 2 * PAD);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = pts.join(' ');
  return (
    <Svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      style={styles.spark}
      pointerEvents="none"
    >
      <Polygon
        points={`${PAD},${H} ${line} ${W - PAD},${H}`}
        fill={colors.accent}
        fillOpacity={0.1}
      />
      <Polyline
        points={line}
        fill="none"
        stroke={colors.accent}
        strokeOpacity={0.55}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
});

const styles = StyleSheet.create({
  spark: { position: 'absolute', right: 0, bottom: 0 },
});
