import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import { colors } from '@/design/tokens';

interface CharacterPortraitProps {
  size?: number;
  level?: number;
  equipped?: Partial<Record<string, string>>;
  pet?: string;
  petStyle?: string;
}

const GOLD = '#C8A96B';

function renderCompanion(species: string, petStyle?: string) {
  const key = species.toLowerCase();
  const cx = 56;
  const cy = 148;

  const styleDecoration = (
    <G>
      {petStyle === 'halo' ? (
        <Circle cx={cx} cy={cy - 4} r={14} stroke="#3A3A3A" strokeWidth={0.7} strokeDasharray="2 2" />
      ) : null}
      {petStyle === 'crest' ? (
        <Polygon
          points={`${cx},164 ${cx + 3},167 ${cx},170 ${cx - 3},167`}
          fill="#0A0A0A"
          stroke={GOLD}
          strokeOpacity={0.55}
          strokeWidth={0.7}
        />
      ) : null}
    </G>
  );

  if (key === 'cat') {
    return (
      <G>
        {styleDecoration}
        <Ellipse cx={cx} cy={154} rx={7} ry={6.5} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.8} />
        <Circle cx={cx} cy={144} r={5.5} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.8} />
        <Path d={`M${cx - 4.5} 140 L${cx - 5.5} 134 L${cx - 1.5} 138`} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.7} />
        <Path d={`M${cx + 4.5} 140 L${cx + 5.5} 134 L${cx + 1.5} 138`} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.7} />
        <Circle cx={cx - 2} cy={144} r={0.9} fill={colors.textSecondary} />
        <Circle cx={cx + 2} cy={144} r={0.9} fill={colors.textSecondary} />
        <Path d={`M${cx + 6} 156 C ${cx + 12} 156, ${cx + 12} 147, ${cx + 8} 146`} stroke="#4A4A4A" strokeWidth={0.8} />
      </G>
    );
  }

  if (key === 'fox') {
    return (
      <G>
        {styleDecoration}
        <Path
          d={`M${cx - 6} 158 C ${cx - 6} 148, ${cx + 6} 148, ${cx + 6} 158 Z`}
          fill="#0E0E0E"
          stroke="#5A5A5A"
          strokeWidth={0.8}
        />
        <Path
          d={`M${cx - 5.5} 143 L${cx} 150 L${cx + 5.5} 143 C ${cx + 5.5} 139, ${cx - 5.5} 139, ${cx - 5.5} 143 Z`}
          fill="#0E0E0E"
          stroke="#5A5A5A"
          strokeWidth={0.8}
        />
        <Path d={`M${cx - 5} 141 L${cx - 7} 134 L${cx - 2} 139`} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.7} />
        <Path d={`M${cx + 5} 141 L${cx + 7} 134 L${cx + 2} 139`} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.7} />
        <Circle cx={cx - 2} cy={143} r={0.9} fill={colors.textSecondary} />
        <Circle cx={cx + 2} cy={143} r={0.9} fill={colors.textSecondary} />
        <Path d={`M${cx - 6} 156 C ${cx - 12} 153, ${cx - 12} 146, ${cx - 7} 147`} stroke="#4A4A4A" strokeWidth={0.8} />
      </G>
    );
  }

  if (key === 'raven') {
    return (
      <G>
        {styleDecoration}
        <Ellipse cx={cx + 1} cy={150} rx={6.5} ry={5} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.8} transform={`rotate(-18 ${cx + 1} 150)`} />
        <Circle cx={cx - 3.5} cy={142} r={4.2} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.8} />
        <Path d={`M${cx - 7.5} 141.5 L${cx - 12.5} 143.5 L${cx - 7.5} 144.5 Z`} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.7} />
        <Circle cx={cx - 4.5} cy={141.2} r={0.8} fill={colors.textSecondary} />
        <Path d={`M${cx - 1} 155 L${cx - 1} 160 M${cx + 3} 154 L${cx + 3.5} 160`} stroke="#4A4A4A" strokeWidth={0.7} />
      </G>
    );
  }

  if (key === 'deer') {
    return (
      <G>
        {styleDecoration}
        <Ellipse cx={cx} cy={151} rx={6} ry={5.5} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.8} />
        <Circle cx={cx} cy={143} r={4.5} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.8} />
        <Path d={`M${cx - 2} 139 L${cx - 5} 132 L${cx - 8} 133 M${cx - 4} 135 L${cx - 3} 130`} stroke="#6A6A6A" strokeWidth={0.7} />
        <Path d={`M${cx + 2} 139 L${cx + 5} 132 L${cx + 8} 133 M${cx + 4} 135 L${cx + 3} 130`} stroke="#6A6A6A" strokeWidth={0.7} />
        <Circle cx={cx - 1.6} cy={143} r={0.8} fill={colors.textSecondary} />
        <Circle cx={cx + 1.6} cy={143} r={0.8} fill={colors.textSecondary} />
        <Path d={`M${cx - 2.5} 156 L${cx - 2.5} 161 M${cx + 2.5} 156 L${cx + 2.5} 161`} stroke="#4A4A4A" strokeWidth={0.7} />
      </G>
    );
  }

  if (key === 'fish') {
    return (
      <G>
        {styleDecoration}
        <Ellipse cx={cx - 1} cy={148} rx={8} ry={4.8} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.8} />
        <Polygon points={`${cx + 7},148 ${cx + 13},143 ${cx + 13},153`} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.8} />
        <Circle cx={cx - 5} cy={147.2} r={0.9} fill={colors.textSecondary} />
        <Path d={`M${cx - 2} 143.5 C ${cx} 140.5, ${cx + 3} 140.5, ${cx + 4} 143.5`} stroke="#3A3A3A" strokeWidth={0.7} />
        <Circle cx={cx - 10} cy={140} r={1.1} stroke="#3A3A3A" strokeWidth={0.6} />
        <Circle cx={cx - 12} cy={135} r={0.8} stroke="#3A3A3A" strokeWidth={0.6} />
      </G>
    );
  }

  // default: owl
  return (
    <G>
      {styleDecoration}
      <Ellipse cx={cx + 3} cy={150} rx={6.5} ry={8.5} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.8} />
      <Circle cx={cx + 3} cy={142} r={5.5} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.8} />
      <Path d={`M${cx - 1.5} 138 L${cx - 3.5} 134 L${cx + 0.5} 136`} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.6} />
      <Path d={`M${cx + 7.5} 138 L${cx + 9.5} 134 L${cx + 5.5} 136`} fill="#0E0E0E" stroke="#5A5A5A" strokeWidth={0.6} />
      <Circle cx={cx + 0.8} cy={142} r={2} stroke="#5A5A5A" strokeWidth={0.7} />
      <Circle cx={cx + 5.2} cy={142} r={2} stroke="#5A5A5A" strokeWidth={0.7} />
      <Circle cx={cx + 0.8} cy={142} r={0.7} fill={colors.textSecondary} />
      <Circle cx={cx + 5.2} cy={142} r={0.7} fill={colors.textSecondary} />
    </G>
  );
}

/**
 * A drawn wanderer, not pixel art and not a photo of a person. Milestone level
 * refines the astrolabe framing and mantle engravings, while equipped items
 * extend the silhouette inside one monochrome architectural line language.
 */
export function CharacterPortrait({
  size = 220,
  level = 1,
  equipped = {},
  pet,
  petStyle,
}: CharacterPortraitProps) {
  const stage = level >= 15 ? 5 : level >= 10 ? 4 : level >= 6 ? 3 : level >= 3 ? 2 : 1;

  const headId = equipped.head ?? '';
  const hasGlasses = headId.includes('glasses');
  const hasHelmet = Boolean(equipped.head) && !hasGlasses;
  const hasCape = Boolean(equipped.cape);
  const hasArmor = Boolean(equipped.armor);
  const weaponId = equipped.weapon ?? '';
  const hasWeapon = Boolean(equipped.weapon);
  const hasSword = weaponId.includes('sword');
  const hasShield = Boolean(equipped.shield);
  const amuletId = equipped.amulet ?? '';
  const hasAmulet = Boolean(equipped.amulet);
  const isLegendaryAmulet = amuletId.includes('curiosity') || amuletId.includes('legendary');
  const isCompassAmulet = amuletId.includes('compass');
  const hasRing = Boolean(equipped.ring);
  const hasBook = Boolean(equipped.book);
  const hasAccessory = Boolean(equipped.accessory);
  const hasSpecial = Boolean(equipped.special);

  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" fill="none">
      {/* Stage 1+: Outer compass ring */}
      <Circle cx={100} cy={100} r={92} stroke="#1F1F1F" strokeWidth={0.8} />
      <Circle cx={100} cy={100} r={82} stroke="#141414" strokeWidth={0.8} />

      {/* Stage 2+: Double inner astrolabe ring */}
      {stage >= 2 ? (
        <Circle cx={100} cy={100} r={75} stroke="#181818" strokeWidth={0.6} strokeDasharray="3 4" />
      ) : null}

      {/* Stage 3+: Faint radial aura lines behind figure */}
      {stage >= 3 ? (
        <G opacity={0.55}>
          {[35, 65, 115, 145, 215, 245, 295, 325].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <Line
                key={deg}
                x1={100 + Math.cos(rad) * 44}
                y1={100 + Math.sin(rad) * 44}
                x2={100 + Math.cos(rad) * 72}
                y2={100 + Math.sin(rad) * 72}
                stroke="#181818"
                strokeWidth={0.6}
              />
            );
          })}
        </G>
      ) : null}

      {/* Compass graduation ticks */}
      {Array.from({ length: 24 }, (_, index) => {
        const angle = (index / 24) * Math.PI * 2;
        const inner = 84;
        const outer = index % 6 === 0 ? 89 : 86;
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

      {/* Stage 3+: Subtle geometric constellation ticks */}
      {stage >= 3 ? (
        <G opacity={0.55}>
          <Path d="M40 42 L44 42 M42 40 L42 44" stroke="#4A4A4A" strokeWidth={0.7} />
          <Path d="M158 46 L162 46 M160 44 L160 48" stroke="#4A4A4A" strokeWidth={0.7} />
          <Path d="M36 130 L40 130 M38 128 L38 132" stroke="#3A3A3A" strokeWidth={0.6} />
          <Path d="M160 134 L164 134 M162 132 L162 136" stroke="#3A3A3A" strokeWidth={0.6} />
        </G>
      ) : null}

      {/* Stage 5: Minimalist fine gold hairline north-star mark */}
      {stage >= 5 ? (
        <G opacity={0.45}>
          <Polygon points="100,6 102.5,11.5 100,14 97.5,11.5" stroke={GOLD} strokeWidth={0.8} fill="none" />
          <Line x1={94} y1={11.5} x2={106} y2={11.5} stroke={GOLD} strokeWidth={0.6} />
        </G>
      ) : null}

      {/* Special slot: fine geometric crest at top of compass ring */}
      {hasSpecial ? (
        <G>
          <Polygon points="100,12 105,19 100,24 95,19" fill="#0B0B0B" stroke={GOLD} strokeOpacity={0.7} strokeWidth={0.85} />
          <Circle cx={100} cy={18.5} r={1.2} fill={GOLD} fillOpacity={0.75} />
        </G>
      ) : null}

      {/* Atmosphere dust */}
      {[
        [48, 62],
        [154, 74],
        [58, 116],
        [146, 124],
        [70, 46],
      ].map(([x, y], index) => (
        <Circle key={index} cx={x} cy={y} r={index % 2 === 0 ? 1 : 0.7} fill={colors.textMuted} opacity={0.45} />
      ))}

      {/* Stage 4+: Architectural geometric halo arc behind shoulders */}
      {stage >= 4 ? (
        <G>
          <Path d="M62 84 A 42 42 0 0 1 138 84" stroke="#2D2D2D" strokeWidth={0.8} fill="none" />
          <Path d="M70 84 A 34 34 0 0 1 130 84" stroke="#1E1E1E" strokeWidth={0.6} fill="none" />
        </G>
      ) : null}

      {/* Ground shadow */}
      <Ellipse cx={100} cy={166} rx={52} ry={7} fill="#0C0C0C" stroke="#232323" strokeWidth={0.6} />

      {/* Cape behind the body */}
      {hasCape ? (
        <G>
          <Path
            d="M78 74 C 60 98, 52 136, 56 162 L 100 152 L 144 162 C 148 136, 140 98, 122 74 Z"
            fill="#0E0E0E"
            stroke="#3A3A3A"
            strokeWidth={0.9}
          />
          {stage >= 4 ? (
            <Path d="M68 106 C 63 128, 62 146, 64 158 M132 106 C 137 128, 138 146, 136 158" stroke="#222222" strokeWidth={0.6} />
          ) : null}
        </G>
      ) : null}

      {/* Weapon: sword vs staff vs default walking stick */}
      {hasWeapon && hasSword ? (
        <G>
          <Line x1={137} y1={72} x2={132} y2={156} stroke="#C4C4C4" strokeWidth={1.1} />
          <Line x1={137} y1={72} x2={134.5} y2={118} stroke="#6A6A6A" strokeWidth={0.6} />
          <Line x1={126} y1={134} x2={141} y2={135.5} stroke="#8A8A8A" strokeWidth={1.2} />
          <Circle cx={131.5} cy={157.5} r={1.8} fill="#141414" stroke="#6A6A6A" strokeWidth={0.8} />
        </G>
      ) : hasWeapon ? (
        <G>
          <Line x1={138} y1={78} x2={128} y2={160} stroke="#6A6A6A" strokeWidth={1.2} />
          <Circle cx={138} cy={72} r={5.5} stroke={colors.textSecondary} strokeWidth={0.9} fill="#0C0C0C" />
          <Circle cx={138} cy={72} r={1.6} fill={colors.textSecondary} />
        </G>
      ) : (
        <Line x1={136} y1={100} x2={132} y2={158} stroke="#2E2E2E" strokeWidth={0.9} />
      )}

      {/* Body / mantle */}
      <Path
        d="M100 66 C 82 70, 76 96, 72 154 L 128 154 C 124 96, 118 70, 100 66 Z"
        fill="#121212"
        stroke="#4A4A4A"
        strokeWidth={0.9}
      />
      <Path d="M100 74 L100 152" stroke="#262626" strokeWidth={0.7} />
      <Path d="M84 96 C 90 100, 110 100, 116 96" stroke="#2E2E2E" strokeWidth={0.6} />
      <Path d="M80 120 C 90 124, 110 124, 120 120" stroke="#232323" strokeWidth={0.6} />

      {/* Stage 2+: Finer mantle seam & shoulder clasp */}
      {stage >= 2 ? (
        <G>
          <Path d="M88 76 L96 104 M112 76 L104 104" stroke="#2C2C2C" strokeWidth={0.65} />
          <Circle cx={89} cy={79} r={1.7} fill="#0E0E0E" stroke="#6A6A6A" strokeWidth={0.7} />
          <Circle cx={111} cy={79} r={1.7} fill="#0E0E0E" stroke="#6A6A6A" strokeWidth={0.7} />
        </G>
      ) : null}

      {/* Stage 3+: Refined traveler collar */}
      {stage >= 3 ? (
        <Path d="M88 70 Q100 78 112 70" stroke="#5A5A5A" strokeWidth={0.8} fill="none" />
      ) : null}

      {/* Stage 4+: Layered mantle folds */}
      {stage >= 4 ? (
        <G>
          <Path d="M84 128 L79 152 M116 128 L121 152" stroke="#2B2B2B" strokeWidth={0.7} />
          <Path d="M74 148 Q100 152 126 148" stroke="#2F2F2F" strokeWidth={0.7} />
        </G>
      ) : null}

      {/* Stage 5: Ceremonial gold mantle trim */}
      {stage >= 5 ? (
        <G opacity={0.45}>
          <Path d="M83 80 C 91 75, 109 75, 117 80" stroke={GOLD} strokeWidth={0.75} fill="none" />
          <Path d="M74 152 L126 152" stroke={GOLD} strokeWidth={0.75} />
        </G>
      ) : null}

      {/* Armor: subtle plate / mantle strap lines */}
      {hasArmor ? (
        <G>
          <Path d="M84 82 L100 94 L116 82" stroke="#6E6E6E" strokeWidth={0.85} fill="none" />
          <Path d="M86 98 L100 106 L114 98" stroke="#4D4D4D" strokeWidth={0.75} fill="none" />
          <Line x1={87} y1={88} x2={113} y2={112} stroke="#444444" strokeWidth={0.75} />
        </G>
      ) : null}

      {/* Shoulders */}
      <Path d="M82 82 C 90 76, 110 76, 118 82" stroke="#555555" strokeWidth={0.8} />

      {/* Head */}
      <Circle cx={100} cy={58} r={8.5} fill="#0D0D0D" stroke="#6A6A6A" strokeWidth={0.8} />

      {/* Glasses over face */}
      {hasGlasses ? (
        <G>
          <Circle cx={96.5} cy={58} r={2.3} fill="#080808" stroke="#C4C4C4" strokeWidth={0.75} />
          <Circle cx={103.5} cy={58} r={2.3} fill="#080808" stroke="#C4C4C4" strokeWidth={0.75} />
          <Line x1={98.8} y1={58} x2={101.2} y2={58} stroke="#C4C4C4" strokeWidth={0.7} />
        </G>
      ) : null}

      {/* Hat or helmet */}
      {hasHelmet ? (
        <G>
          <Path d="M86 52 Q 100 30 114 52 Z" fill="#161616" stroke="#6A6A6A" strokeWidth={0.9} />
          <Path d="M92 46 Q 100 38 108 46" stroke="#3A3A3A" strokeWidth={0.6} />
          <Line x1={100} y1={39} x2={100} y2={51} stroke="#555555" strokeWidth={0.7} />
        </G>
      ) : (
        <G>
          <Path d="M86 50 Q 100 28 114 50 Z" fill="#141414" stroke="#555555" strokeWidth={0.9} />
          <Ellipse cx={100} cy={51} rx={23} ry={4.6} fill="#101010" stroke="#5A5A5A" strokeWidth={0.8} />
          <Path d="M88 51 Q 100 48 112 51" stroke="#2E2E2E" strokeWidth={0.6} />
        </G>
      )}

      {/* Feet */}
      <Ellipse cx={90} cy={157} rx={6} ry={2.4} fill="#1A1A1A" stroke="#3A3A3A" strokeWidth={0.5} />
      <Ellipse cx={110} cy={157} rx={6} ry={2.4} fill="#1A1A1A" stroke="#3A3A3A" strokeWidth={0.5} />

      {/* Shield */}
      {hasShield ? (
        <G>
          <Path d="M64 110 L64 128 L72 136 L80 128 L80 110 Z" fill="#101010" stroke="#6A6A6A" strokeWidth={0.8} />
          <Path d="M72 114 L72 130" stroke="#3A3A3A" strokeWidth={0.6} />
        </G>
      ) : null}

      {/* Amulet */}
      {hasAmulet ? (
        <G>
          <Path d="M96 84 L100 90 L104 84" stroke="#8A8A8A" strokeWidth={0.7} />
          {isCompassAmulet ? (
            <G>
              <Circle cx={100} cy={92} r={3} fill="#0D0D0D" stroke="#C4C4C4" strokeWidth={0.7} />
              <Path d="M100 89.5 L100 94.5 M97.5 92 L102.5 92" stroke="#8A8A8A" strokeWidth={0.5} />
            </G>
          ) : (
            <Circle
              cx={100}
              cy={91}
              r={2.2}
              fill={isLegendaryAmulet ? GOLD : '#BDBDBD'}
            />
          )}
        </G>
      ) : null}

      {/* Ring: subtle gleam near hand */}
      {hasRing ? (
        <G>
          <Circle cx={131} cy={118} r={2.1} stroke="#C4C4C4" strokeWidth={0.75} fill="#0D0D0D" />
          <Path d="M131 113.5 L131 115.2 M131 120.8 L131 122.5 M126.5 118 L128.2 118 M133.8 118 L135.5 118" stroke="#8A8A8A" strokeWidth={0.6} />
        </G>
      ) : null}

      {/* Book: minimalist open codex hovering quietly on left */}
      {hasBook ? (
        <G>
          <Path d="M44 88 C 49 86, 53 87, 55 90 L55 104 C 53 101, 49 100, 44 102 Z" fill="#0D0D0D" stroke="#6A6A6A" strokeWidth={0.8} />
          <Path d="M66 88 C 61 86, 57 87, 55 90 L55 104 C 57 101, 61 100, 66 102 Z" fill="#0D0D0D" stroke="#6A6A6A" strokeWidth={0.8} />
          <Line x1={47} y1={92} x2={52} y2={93} stroke="#3A3A3A" strokeWidth={0.6} />
          <Line x1={47} y1={96} x2={52} y2={97} stroke="#3A3A3A" strokeWidth={0.6} />
          <Line x1={58} y1={93} x2={63} y2={92} stroke="#3A3A3A" strokeWidth={0.6} />
          <Line x1={58} y1={97} x2={63} y2={96} stroke="#3A3A3A" strokeWidth={0.6} />
        </G>
      ) : null}

      {/* Accessory: hanging traveler lantern / pocket astrolabe */}
      {hasAccessory ? (
        <G>
          <Line x1={117} y1={114} x2={121} y2={121} stroke="#6A6A6A" strokeWidth={0.7} />
          <Path d="M117.5 121 L124.5 121 L125.5 129 L116.5 129 Z" fill="#0B0B0B" stroke="#8A8A8A" strokeWidth={0.8} />
          <Line x1={121} y1={123.5} x2={121} y2={126.5} stroke="#C4C4C4" strokeWidth={0.8} />
        </G>
      ) : null}

      {/* Companion */}
      {pet ? renderCompanion(pet, petStyle) : null}

      {/* Base line */}
      <Line x1={40} y1={172} x2={160} y2={172} stroke="#1E1E1E" strokeWidth={0.6} />
      <Rect x={96} y={170.5} width={8} height={1} fill="#3A3A3A" />
    </Svg>
  );
}
