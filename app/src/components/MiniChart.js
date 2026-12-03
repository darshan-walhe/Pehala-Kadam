import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { COLORS } from '../constants/theme';

export default function MiniChart({
  history = [],
  width = 116,
  height = 46,
  positive = true,
}) {
  const values = history.map((h) => Number(h.pricePaise || 0)).filter((v) => v > 0);
  if (values.length < 2) {
    return <View style={{ width, height }} />;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const padX = 4;
  const padY = 6;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const coords = values.map((val, idx) => {
    const x = padX + (idx / (values.length - 1)) * plotW;
    const y = padY + plotH - ((val - min) / span) * plotH;
    return { x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  const strokeColor = positive ? COLORS.success : COLORS.danger;
  const last = coords[coords.length - 1];
  const gradId = `grad-${positive ? 'up' : 'dn'}`;

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={strokeColor} stopOpacity="0.22" />
            <Stop offset="1" stopColor={strokeColor} stopOpacity="0.0" />
          </LinearGradient>
        </Defs>
        <Path d={areaPath} fill={`url(#${gradId})`} />
        <Path d={linePath} stroke={strokeColor} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        <Circle cx={last.x} cy={last.y} r={3.2} fill={strokeColor} />
      </Svg>
    </View>
  );
}
