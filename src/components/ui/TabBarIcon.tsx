import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type TabIconName = 'budget' | 'accounts' | 'add' | 'insights' | 'settings' | 'tools';

interface TabBarIconProps {
  name: TabIconName;
  color: string;
  size?: number;
}

// Simple single-color line icons (react-native-svg — already a dependency,
// no icon-font package needed for just a handful of glyphs) — flat outline
// style like YNAB's tab bar, not filled/colorful.
export function TabBarIcon({ name, color, size = 22 }: TabBarIconProps) {
  const stroke = { stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'budget' ? (
        <>
          <Rect x="3" y="4" width="18" height="16" rx="2" {...stroke} />
          <Path d="M3 9h18" {...stroke} />
          <Path d="M8 13.5h3" {...stroke} />
          <Path d="M8 16.5h6" {...stroke} />
        </>
      ) : name === 'accounts' ? (
        <>
          <Path d="M3 10l9-6 9 6" {...stroke} />
          <Path d="M5 10v9M10 10v9M14 10v9M19 10v9" {...stroke} />
          <Path d="M3 19h18" {...stroke} />
        </>
      ) : name === 'add' ? (
        // Bolder stroke than the others — this one's an action button
        // standing in for a tab, not a destination, so it reads a little
        // heavier at a glance.
        <Path d="M12 4v16M4 12h16" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
      ) : name === 'insights' ? (
        <>
          <Path d="M4 20V11" {...stroke} />
          <Path d="M11 20V6" {...stroke} />
          <Path d="M18 20v-7" {...stroke} />
        </>
      ) : name === 'tools' ? (
        <>
          <Rect x="4" y="4" width="7" height="7" rx="1.5" {...stroke} />
          <Rect x="13" y="4" width="7" height="7" rx="1.5" {...stroke} />
          <Rect x="4" y="13" width="7" height="7" rx="1.5" {...stroke} />
          <Rect x="13" y="13" width="7" height="7" rx="1.5" {...stroke} />
        </>
      ) : (
        <>
          <Path d="M3 6h18" {...stroke} />
          <Circle cx="8" cy="6" r="2" fill={color} />
          <Path d="M3 12h18" {...stroke} />
          <Circle cx="16" cy="12" r="2" fill={color} />
          <Path d="M3 18h18" {...stroke} />
          <Circle cx="8" cy="18" r="2" fill={color} />
        </>
      )}
    </Svg>
  );
}
