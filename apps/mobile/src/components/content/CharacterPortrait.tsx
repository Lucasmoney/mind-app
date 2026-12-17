import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import type { EquipmentSlot } from '@mind/core';
import { colors } from '@/design/tokens';

interface CharacterPortraitProps {
  size?: number;
  equipped?: Partial<Record<EquipmentSlot, string>>;
  pet?: string;
}

/**
 * A drawn wanderer, not pixel art and not a photo of a person. Equipment
 * changes the silhouette (hat, cape, weapon, shield, amulet), all inside one
 * monochrome line language.
 */
export function CharacterPortrait({ size = 220, equipped = {}, pet }: CharacterPortraitProps) {
  const hasHat = Boolean(equipped.head);
  const hasCape = Boolean(equipped.cape);
  const hasWeapon = Boolean(equipped.weapon);
  const hasShield = Boolean(equipped.shield);
  const hasAmulet = Boolean(equipped.amulet);

  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" fill="none">
      <Circle cx={100} cy={100} r={92} stroke="#1F1F1F" strokeWidth={0.8} />
      <Circle cx={100} cy={100} r={82} stroke="#141414" strokeWidth={0.8} />
      {Array.from({ length: 24 }, (_, index) => {
        const angle = (index / 24) * Math.PI * 2;
        const inner = 84;
        const outer = index % 6 === 0 ? 88 : 86;
        return (
          <Line
            key={index}
            x1={100 + Math.cos(angle) * inner}
            y1={100 + Math.sin(angle) * inner}
            x2={100 + Math.cos(angle) * outer}
            y2={100 + Math.sin(angle) * outer}
            stroke={index % 6 === 0 ? '#3A3A3A' : '#1E1E1E'}
            strokeWidth={0.7}
          />
        );
      })}

      {/* atmosphere */}
      {[
        [48, 62],
        [154, 74],
        [58, 116],
        [146, 124],
        [70, 46],
      ].map(([x, y], index) => (
        <Circle key={index} cx={x} cy={y} r={index % 2 === 0 ? 1 : 0.7} fill={colors.textMuted} opacity={0.45} />
      ))}

      <Ellipse cx={100} cy={166} rx={52} ry={7} fill="#0C0C0C" stroke="#232323" strokeWidth={0.6} />

      {/* cape behind the body */}
      {hasCape ? (
        <Path
          d="M78 74 C 60 98, 52 136, 56 162 L 100 152 L 144 162 C 148 136, 140 98, 122 74 Z"
          fill="#0E0E0E"
          stroke="#3A3A3A"
          strokeWidth={0.9}
        />
      ) : null}

      {/* staff */}
      {hasWeapon ? (
        <G>
          <Line x1={138} y1={78} x2={128} y2={160} stroke="#6A6A6A" strokeWidth={1.2} />
          <Circle cx={138} cy={72} r={5.5} stroke={colors.textSecondary} strokeWidth={0.9} fill="#0C0C0C" />
          <Circle cx={138} cy={72} r={1.6} fill={colors.textSecondary} />
        </G>
      ) : (
        <Line x1={136} y1={100} x2={132} y2={158} stroke="#2E2E2E" strokeWidth={0.9} />
      )}

      {/* body */}
      <Path
        d="M100 66 C 82 70, 76 96, 72 154 L 128 154 C 124 96, 118 70, 100 66 Z"
        fill="#121212"
        stroke="#4A4A4A"
        strokeWidth={0.9}
      />
      <Path d="M100 74 L100 152" stroke="#262626" strokeWidth={0.7} />
      <Path d="M84 96 C 90 100, 110 100, 116 96" stroke="#2E2E2E" strokeWidth={0.6} />
      <Path d="M80 120 C 90 124, 110 124, 120 120" stroke="#232323" strokeWidth={0.6} />

      {/* shoulders */}
      <Path d="M82 82 C 90 76, 110 76, 118 82" stroke="#555555" strokeWidth={0.8} />

      {/* head */}
      <Circle cx={100} cy={58} r={8.5} fill="#0D0D0D" stroke="#6A6A6A" strokeWidth={0.8} />

      {/* hat or helmet */}
      {hasHat ? (
        <G>
          <Path d="M86 52 Q 100 30 114 52 Z" fill="#161616" stroke="#6A6A6A" strokeWidth={0.9} />
          <Path d="M92 46 Q 100 38 108 46" stroke="#3A3A3A" strokeWidth={0.6} />
        </G>
      ) : (
        <G>
          <Path d="M86 50 Q 100 28 114 50 Z" fill="#141414" stroke="#555555" strokeWidth={0.9} />
          <Ellipse cx={100} cy={51} rx={23} ry={4.6} fill="#101010" stroke="#5A5A5A" strokeWidth={0.8} />
          <Path d="M88 51 Q 100 48 112 51" stroke="#2E2E2E" strokeWidth={0.6} />
        </G>
      )}

      {/* feet */}
      <Ellipse cx={90} cy={157} rx={6} ry={2.4} fill="#1A1A1A" stroke="#3A3A3A" strokeWidth={0.5} />
      <Ellipse cx={110} cy={157} rx={6} ry={2.4} fill="#1A1A1A" stroke="#3A3A3A" strokeWidth={0.5} />

      {/* shield */}
      {hasShield ? (
        <G>
          <Path d="M64 110 L64 128 L72 136 L80 128 L80 110 Z" fill="#101010" stroke="#6A6A6A" strokeWidth={0.8} />
          <Path d="M72 114 L72 130" stroke="#3A3A3A" strokeWidth={0.6} />
        </G>
      ) : null}

      {/* amulet */}
      {hasAmulet ? (
        <G>
          <Path d="M96 84 L100 90 L104 84" stroke="#8A8A8A" strokeWidth={0.7} />
          <Circle cx={100} cy={91} r={2.2} fill="#BDBDBD" />
        </G>
      ) : null}

      {/* companion */}
      {pet === 'owl' ? (
        <G>
          <Ellipse cx={62} cy={150} rx={7} ry={9} fill="#101010" stroke="#5A5A5A" strokeWidth={0.8} />
          <Circle cx={62} cy={142} r={6} fill="#101010" stroke="#5A5A5A" strokeWidth={0.8} />
          <Path d="M57 138 L55 134 L59 136" fill="#101010" stroke="#5A5A5A" strokeWidth={0.6} />
          <Path d="M67 138 L69 134 L65 136" fill="#101010" stroke="#5A5A5A" strokeWidth={0.6} />
          <Circle cx={59.5} cy={142} r={1.2} fill={colors.textSecondary} />
          <Circle cx={64.5} cy={142} r={1.2} fill={colors.textSecondary} />
        </G>
      ) : null}

      {/* base line */}
      <Line x1={40} y1={172} x2={160} y2={172} stroke="#1E1E1E" strokeWidth={0.6} />
      <Rect x={96} y={170.5} width={8} height={1} fill="#3A3A3A" />
    </Svg>
  );
}
