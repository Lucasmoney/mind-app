import Svg, { Circle, Ellipse, G, Line, Path, Polygon } from 'react-native-svg';
import type { Rarity } from '@mind/core';
import { colors } from '@/design/tokens';

interface PetGlyphProps {
  species: string;
  size?: number;
  rarity?: Rarity;
}

/** Line-art companions. No pixel art, no emoji. */
export function PetGlyph({ species, size = 56, rarity }: PetGlyphProps) {
  const accent = rarity === 'legendary' ? colors.gold : colors.textSecondary;
  const dim = '#3A3A3A';
  const key = species.toLowerCase();

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      {key === 'fox' ? (
        <G>
          <Path d="M18 26 L14 14 L26 20 Z" fill="#111" stroke={accent} strokeWidth={1} />
          <Path d="M46 26 L50 14 L38 20 Z" fill="#111" stroke={accent} strokeWidth={1} />
          <Path d="M18 26 C 18 18, 46 18, 46 26 C 46 40, 32 50, 32 50 C 32 50, 18 40, 18 26 Z" fill="#111" stroke={accent} strokeWidth={1} />
          <Circle cx={26} cy={28} r={1.6} fill={accent} />
          <Circle cx={38} cy={28} r={1.6} fill={accent} />
          <Path d="M30 36 L32 38 L34 36" stroke={accent} strokeWidth={0.9} />
          <Path d="M32 38 L32 43" stroke={dim} strokeWidth={0.8} />
          <Path d="M22 44 C 26 48, 38 48, 42 44" stroke={dim} strokeWidth={0.7} />
        </G>
      ) : key === 'cat' ? (
        <G>
          <Path d="M20 24 L18 14 L28 20" fill="#111" stroke={accent} strokeWidth={1} />
          <Path d="M44 24 L46 14 L36 20" fill="#111" stroke={accent} strokeWidth={1} />
          <Circle cx={32} cy={30} r={14} fill="#111" stroke={accent} strokeWidth={1} />
          <Circle cx={27} cy={29} r={1.5} fill={accent} />
          <Circle cx={37} cy={29} r={1.5} fill={accent} />
          <Path d="M30 35 Q32 37 34 35" stroke={accent} strokeWidth={0.8} />
          <Line x1={20} y1={33} x2={10} y2={31} stroke={dim} strokeWidth={0.7} />
          <Line x1={20} y1={35} x2={10} y2={37} stroke={dim} strokeWidth={0.7} />
          <Line x1={44} y1={33} x2={54} y2={31} stroke={dim} strokeWidth={0.7} />
          <Line x1={44} y1={35} x2={54} y2={37} stroke={dim} strokeWidth={0.7} />
          <Path d="M26 46 C 30 50, 34 50, 38 46" stroke={dim} strokeWidth={0.7} />
        </G>
      ) : key === 'raven' ? (
        <G>
          <Ellipse cx={34} cy={34} rx={12} ry={9} fill="#111" stroke={accent} strokeWidth={1} transform="rotate(-14 34 34)" />
          <Circle cx={24} cy={24} r={7} fill="#111" stroke={accent} strokeWidth={1} />
          <Path d="M17 24 L8 27 L17 29 Z" fill="#111" stroke={accent} strokeWidth={0.9} />
          <Circle cx={23} cy={22} r={1.2} fill={accent} />
          <Path d="M38 32 C 46 28, 50 34, 44 40" stroke={dim} strokeWidth={0.8} />
          <Path d="M30 50 L30 56 M38 48 L39 56" stroke={dim} strokeWidth={0.8} />
        </G>
      ) : key === 'deer' ? (
        <G>
          <Path d="M32 40 C 24 40, 22 32, 28 28 C 30 24, 34 24, 36 28 C 42 32, 40 40, 32 40 Z" fill="#111" stroke={accent} strokeWidth={1} />
          <Path d="M28 26 L24 18 L20 20 M28 26 L26 16 M36 26 L40 18 L44 20 M36 26 L38 16" stroke={accent} strokeWidth={0.9} />
          <Circle cx={29} cy={32} r={1.2} fill={accent} />
          <Circle cx={35} cy={32} r={1.2} fill={accent} />
          <Path d="M30 44 L30 54 M34 44 L34 54" stroke={dim} strokeWidth={0.8} />
        </G>
      ) : key === 'fish' ? (
        <G>
          <Ellipse cx={30} cy={34} rx={14} ry={8} fill="#111" stroke={accent} strokeWidth={1} />
          <Polygon points="44,34 54,26 54,42" fill="#111" stroke={accent} strokeWidth={1} />
          <Circle cx={22} cy={32} r={1.4} fill={accent} />
          <Path d="M28 26 C 32 22, 36 22, 38 26" stroke={dim} strokeWidth={0.7} />
          <Circle cx={14} cy={24} r={1.6} stroke={dim} strokeWidth={0.7} />
          <Circle cx={10} cy={18} r={1} stroke={dim} strokeWidth={0.6} />
        </G>
      ) : (
        <G>
          <Ellipse cx={32} cy={38} rx={11} ry={13} fill="#111" stroke={accent} strokeWidth={1} />
          <Circle cx={32} cy={24} r={9} fill="#111" stroke={accent} strokeWidth={1} />
          <Path d="M24 18 L23 12 L28 16" fill="#111" stroke={accent} strokeWidth={0.8} />
          <Path d="M40 18 L41 12 L36 16" fill="#111" stroke={accent} strokeWidth={0.8} />
          <Circle cx={28} cy={24} r={2.4} stroke={accent} strokeWidth={0.8} />
          <Circle cx={36} cy={24} r={2.4} stroke={accent} strokeWidth={0.8} />
          <Circle cx={28} cy={24} r={0.8} fill={accent} />
          <Circle cx={36} cy={24} r={0.8} fill={accent} />
          <Path d="M30 30 L32 32 L34 30" stroke={accent} strokeWidth={0.8} />
          <Path d="M25 48 L25 53 M39 48 L39 53" stroke={dim} strokeWidth={0.8} />
        </G>
      )}
    </Svg>
  );
}
