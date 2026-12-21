import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';

interface EquipmentGlyphProps {
  artKey?: string;
  slot?: string;
  rarity?: string;
  size?: number;
}

const GOLD = '#C8A96B';

/**
 * Bespoke minimalist monochrome SVG line-art illustrations for equipment,
 * codices, relics and studio artifacts.
 */
export function EquipmentGlyph({
  artKey,
  slot,
  rarity,
  size = 44,
}: EquipmentGlyphProps) {
  const stroke = rarity === 'legendary' ? GOLD : '#C4C4C4';
  const primary = rarity === 'legendary' ? GOLD : '#FFFFFF';
  const dim = '#3A3A3A';
  const key = (artKey ?? slot ?? 'cosmetic').toLowerCase();

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      {key === 'cape' ? (
        <G>
          <Path
            d="M22 14 L42 14 L48 52 L32 46 L16 52 Z"
            fill="#111111"
            stroke={stroke}
            strokeWidth={1.1}
          />
          <Path d="M24 14 Q32 20 40 14" stroke={primary} strokeWidth={1} />
          <Path d="M32 20 L32 46" stroke={dim} strokeWidth={0.9} />
          <Path d="M24 26 L21 48 M40 26 L43 48" stroke={dim} strokeWidth={0.8} />
        </G>
      ) : key === 'glasses' ? (
        <G>
          <Circle cx={21} cy={34} r={8.5} fill="#111111" stroke={primary} strokeWidth={1.1} />
          <Circle cx={43} cy={34} r={8.5} fill="#111111" stroke={primary} strokeWidth={1.1} />
          <Path d="M29.5 34 Q32 31 34.5 34" stroke={stroke} strokeWidth={1.1} />
          <Path d="M12.5 33 L8 22 L12 20" stroke={dim} strokeWidth={1} />
          <Path d="M51.5 33 L56 22 L52 20" stroke={dim} strokeWidth={1} />
          <Line x1={18} y1={31} x2={22} y2={37} stroke={dim} strokeWidth={0.8} />
          <Line x1={40} y1={31} x2={44} y2={37} stroke={dim} strokeWidth={0.8} />
        </G>
      ) : key === 'helmet' || key === 'head' ? (
        <G>
          <Path
            d="M16 42 C 16 22, 22 13, 32 13 C 42 13, 48 22, 48 42 L42 50 L36 44 L28 44 L22 50 Z"
            fill="#111111"
            stroke={stroke}
            strokeWidth={1.1}
          />
          <Line x1={32} y1={13} x2={32} y2={34} stroke={primary} strokeWidth={1} />
          <Path d="M20 34 L44 34" stroke={dim} strokeWidth={1} />
          <Path d="M22 39 L28 39 M36 39 L42 39" stroke={primary} strokeWidth={1} />
        </G>
      ) : key === 'armor' ? (
        <G>
          <Path
            d="M20 14 L26 14 L32 20 L38 14 L44 14 L50 24 L45 30 L45 50 L19 50 L19 30 L14 24 Z"
            fill="#111111"
            stroke={stroke}
            strokeWidth={1.1}
          />
          <Path d="M22 28 L32 34 L42 28" stroke={primary} strokeWidth={1} />
          <Line x1={32} y1={20} x2={32} y2={50} stroke={dim} strokeWidth={0.9} />
          <Path d="M21 41 L43 41" stroke={dim} strokeWidth={0.8} />
        </G>
      ) : key === 'sword' || key === 'weapon' ? (
        <G>
          <Polygon points="48,10 52,14 26,40 22,36" fill="#111111" stroke={primary} strokeWidth={1.1} />
          <Line x1={49} y1={13} x2={25} y2={37} stroke={dim} strokeWidth={0.8} />
          <Line x1={18} y1={32} x2={30} y2={44} stroke={stroke} strokeWidth={1.2} />
          <Line x1={22} y1={40} x2={15} y2={47} stroke={stroke} strokeWidth={1.2} />
          <Circle cx={13.5} cy={48.5} r={2.4} fill="#111111" stroke={primary} strokeWidth={1} />
        </G>
      ) : key === 'staff' ? (
        <G>
          <Line x1={42} y1={21} x2={18} y2={53} stroke={stroke} strokeWidth={1.2} />
          <Circle cx={45} cy={17} r={6.5} fill="#111111" stroke={primary} strokeWidth={1.1} />
          <Circle cx={45} cy={17} r={2} fill={primary} />
          <Circle cx={45} cy={17} r={10} stroke={dim} strokeWidth={0.7} strokeDasharray="2 3" />
        </G>
      ) : key === 'shield' ? (
        <G>
          <Path
            d="M17 15 L32 12 L47 15 L45 35 C 44 43, 38 49, 32 53 C 26 49, 20 43, 19 35 Z"
            fill="#111111"
            stroke={stroke}
            strokeWidth={1.1}
          />
          <Line x1={32} y1={16} x2={32} y2={48} stroke={dim} strokeWidth={0.9} />
          <Line x1={21} y1={28} x2={43} y2={28} stroke={dim} strokeWidth={0.9} />
          <Circle cx={32} cy={28} r={3} fill="#111111" stroke={primary} strokeWidth={1} />
        </G>
      ) : key === 'ring' ? (
        <G>
          <Circle cx={32} cy={35} r={14} fill="#111111" stroke={stroke} strokeWidth={1.2} />
          <Circle cx={32} cy={35} r={9.5} fill="#000000" stroke={dim} strokeWidth={0.9} />
          <Polygon points="32,14 37,20 32,25 27,20" fill="#111111" stroke={primary} strokeWidth={1.1} />
          <Line x1={32} y1={10} x2={32} y2={12} stroke={dim} strokeWidth={0.8} />
        </G>
      ) : key === 'amulet' ? (
        <G>
          <Path d="M20 14 Q32 24 44 14" stroke={dim} strokeWidth={1} />
          <Path d="M20 14 L29 29 M44 14 L35 29" stroke={stroke} strokeWidth={0.9} />
          <Circle cx={32} cy={37} r={9.5} fill="#111111" stroke={stroke} strokeWidth={1.1} />
          <Polygon points="32,31 36.5,37 32,43 27.5,37" fill="#111111" stroke={primary} strokeWidth={1} />
          <Circle cx={32} cy={37} r={1.6} fill={primary} />
        </G>
      ) : key === 'compass' ? (
        <G>
          <Circle cx={32} cy={34} r={17} fill="#111111" stroke={stroke} strokeWidth={1.1} />
          <Circle cx={32} cy={34} r={12.5} stroke={dim} strokeWidth={0.8} />
          <Circle cx={32} cy={13} r={2.5} stroke={stroke} strokeWidth={1} />
          <Polygon points="32,23 35.5,34 32,45 28.5,34" fill="#111111" stroke={primary} strokeWidth={1} />
          <Line x1={18} y1={34} x2={22} y2={34} stroke={dim} strokeWidth={0.9} />
          <Line x1={42} y1={34} x2={46} y2={34} stroke={dim} strokeWidth={0.9} />
        </G>
      ) : key === 'book' || key === 'codex' || key === 'atlas' ? (
        <G>
          <Path
            d="M12 18 C 20 15, 28 17, 32 21 L32 48 C 28 44, 20 42, 12 45 Z"
            fill="#111111"
            stroke={stroke}
            strokeWidth={1.1}
          />
          <Path
            d="M52 18 C 44 15, 36 17, 32 21 L32 48 C 36 44, 44 42, 52 45 Z"
            fill="#111111"
            stroke={stroke}
            strokeWidth={1.1}
          />
          <Line x1={17} y1={24} x2={27} y2={25} stroke={dim} strokeWidth={0.9} />
          <Line x1={17} y1={30} x2={27} y2={31} stroke={dim} strokeWidth={0.9} />
          <Line x1={17} y1={36} x2={25} y2={37} stroke={dim} strokeWidth={0.9} />
          {key === 'atlas' ? (
            <Circle cx={42} cy={31} r={5} stroke={primary} strokeWidth={0.9} />
          ) : (
            <>
              <Line x1={37} y1={25} x2={47} y2={24} stroke={dim} strokeWidth={0.9} />
              <Line x1={37} y1={31} x2={47} y2={30} stroke={dim} strokeWidth={0.9} />
            </>
          )}
        </G>
      ) : key === 'lantern' || key === 'accessory' ? (
        <G>
          <Path d="M26 16 C 26 11, 38 11, 38 16" stroke={stroke} strokeWidth={1} />
          <Line x1={22} y1={18} x2={42} y2={18} stroke={stroke} strokeWidth={1.1} />
          <Path d="M23 18 L20 44 L44 44 L41 18 Z" fill="#111111" stroke={stroke} strokeWidth={1.1} />
          <Line x1={19} y1={48} x2={45} y2={48} stroke={dim} strokeWidth={1.1} />
          <Path d="M32 25 C 35 29, 35 35, 32 37 C 29 35, 29 29, 32 25 Z" stroke={primary} strokeWidth={1} />
        </G>
      ) : key === 'astrolabe' ? (
        <G>
          <Circle cx={32} cy={34} r={16} fill="#111111" stroke={stroke} strokeWidth={1.1} />
          <Circle cx={32} cy={30} r={10} stroke={dim} strokeWidth={0.9} />
          <Ellipse cx={32} cy={34} rx={15} ry={6} stroke={primary} strokeWidth={0.9} transform="rotate(-28 32 34)" />
          <Line x1={32} y1={12} x2={32} y2={54} stroke={dim} strokeWidth={0.8} />
          <Circle cx={32} cy={34} r={1.8} fill={primary} />
        </G>
      ) : key === 'hourglass' ? (
        <G>
          <Line x1={20} y1={14} x2={44} y2={14} stroke={stroke} strokeWidth={1.2} />
          <Line x1={20} y1={50} x2={44} y2={50} stroke={stroke} strokeWidth={1.2} />
          <Path d="M23 14 C 23 26, 30 30, 32 32 C 34 30, 41 26, 41 14 Z" fill="#111111" stroke={stroke} strokeWidth={1} />
          <Path d="M23 50 C 23 38, 30 34, 32 32 C 34 34, 41 38, 41 50 Z" fill="#111111" stroke={stroke} strokeWidth={1} />
          <Path d="M26 47 L38 47 L32 41 Z" fill={primary} fillOpacity={0.6} />
          <Line x1={32} y1={32} x2={32} y2={42} stroke={dim} strokeWidth={0.8} />
        </G>
      ) : key === 'seal' || key === 'special' ? (
        <G>
          <Circle cx={32} cy={32} r={17} fill="#111111" stroke={stroke} strokeWidth={1.1} strokeDasharray="3 2" />
          <Circle cx={32} cy={32} r={12} stroke={primary} strokeWidth={1} />
          <Polygon points="32,22 39,32 32,42 25,32" fill="#111111" stroke={primary} strokeWidth={1} />
          <Circle cx={32} cy={32} r={1.8} fill={primary} />
        </G>
      ) : key === 'monolith' ? (
        <G>
          <Polygon points="26,12 38,14 42,50 22,50" fill="#111111" stroke={stroke} strokeWidth={1.1} />
          <Line x1={32} y1={13} x2={32} y2={50} stroke={dim} strokeWidth={0.9} />
          <Line x1={16} y1={52} x2={48} y2={52} stroke={dim} strokeWidth={1} />
          <Circle cx={32} cy={26} r={2.2} stroke={primary} strokeWidth={0.9} />
        </G>
      ) : key === 'egg' ? (
        <G>
          <Path
            d="M32 13 C 42 13, 47 29, 47 38 C 47 47, 40 52, 32 52 C 24 52, 17 47, 17 38 C 17 29, 22 13, 32 13 Z"
            fill="#111111"
            stroke={stroke}
            strokeWidth={1.1}
          />
          <Path d="M20 34 L27 31 L33 36 L40 31 L45 35" stroke={dim} strokeWidth={0.9} />
          <Circle cx={32} cy={25} r={1.6} fill={primary} />
        </G>
      ) : (
        // cosmetic / default geometric emblem
        <G>
          <Rect x={16} y={16} width={32} height={32} rx={6} fill="#111111" stroke={stroke} strokeWidth={1.1} />
          <Circle cx={32} cy={32} r={9} stroke={primary} strokeWidth={1} />
          <Polygon points="32,26 36,32 32,38 28,32" stroke={dim} strokeWidth={0.9} />
        </G>
      )}
    </Svg>
  );
}
