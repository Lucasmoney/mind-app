import { View, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { colors, radius } from '@/design/tokens';

/**
 * Procedural editorial artwork. MIND ships no stock photography and no
 * third-party thumbnails: every cover is generated from a seed, in one
 * monochrome language, so the app looks like itself on every screen.
 */

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function makeRandom(seed: string): () => number {
  let state = hashString(seed);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const MOTIFS = ['orbit', 'horizon', 'columns', 'wave', 'grid', 'peak', 'rings'] as const;

interface ArtworkProps {
  seed: string;
  style?: ViewStyle;
  height?: number;
  quiet?: boolean;
}

export function Artwork({ seed, style, height, quiet }: ArtworkProps) {
  const random = makeRandom(seed);
  const motif = MOTIFS[hashString(seed) % MOTIFS.length] ?? 'orbit';
  const offset = 8 + random() * 24;
  const dots = Array.from({ length: 16 }, () => ({
    x: random() * 160,
    y: random() * 90,
    r: random() * 0.9 + 0.3,
    o: random() * 0.16 + 0.04,
  }));

  const stroke = quiet ? '#262626' : '#333333';
  const bright = quiet ? '#8A8A8A' : '#C9C9C9';
  const dim = quiet ? '#1C1C1C' : '#252525';

  return (
    <View style={[{ width: '100%', height: height ?? 90, backgroundColor: '#0A0A0A', overflow: 'hidden' }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice">
        <Rect x={0} y={0} width={160} height={90} fill="#0A0A0A" />
        {motif === 'orbit' ? (
          <G>
            <Ellipse cx={80} cy={45} rx={52} ry={20} stroke={stroke} strokeWidth={0.6} fill="none" transform="rotate(-18 80 45)" />
            <Ellipse cx={80} cy={45} rx={38} ry={14} stroke={dim} strokeWidth={0.6} fill="none" transform="rotate(-18 80 45)" />
            <Ellipse cx={80} cy={45} rx={24} ry={9} stroke={stroke} strokeWidth={0.6} fill="none" transform="rotate(-18 80 45)" />
            <Circle cx={104} cy={30} r={2} fill={bright} />
            <Circle cx={80} cy={45} r={1.2} fill={stroke} />
            <Line x1={0} y1={72} x2={160} y2={72} stroke={dim} strokeWidth={0.5} />
          </G>
        ) : motif === 'horizon' ? (
          <G>
            <Line x1={0} y1={62} x2={160} y2={62} stroke={stroke} strokeWidth={0.6} />
            <Circle cx={108} cy={62} r={26} stroke={stroke} strokeWidth={0.7} fill="#101010" />
            <Circle cx={108} cy={62} r={26} fill="none" stroke={dim} strokeWidth={3} opacity={0.5} />
            <Line x1={16} y1={70} x2={46} y2={70} stroke={dim} strokeWidth={0.5} />
            <Line x1={16} y1={74} x2={34} y2={74} stroke={dim} strokeWidth={0.5} />
            <Circle cx={40} cy={30} r={1.4} fill={bright} />
          </G>
        ) : motif === 'columns' ? (
          <G>
            {Array.from({ length: 9 }, (_, index) => {
              const x = 18 + index * 15;
              const h = 16 + ((index * 13) % 40);
              return <Line key={index} x1={x} y1={70 - h} x2={x} y2={70} stroke={index % 3 === 0 ? stroke : dim} strokeWidth={index % 3 === 0 ? 0.8 : 0.5} />;
            })}
            <Line x1={12} y1={70} x2={148} y2={70} stroke={stroke} strokeWidth={0.6} />
            <Circle cx={118} cy={30} r={10} stroke={bright} strokeWidth={0.6} fill="none" />
          </G>
        ) : motif === 'wave' ? (
          <G>
            {Array.from({ length: 5 }, (_, index) => {
              const y = 34 + index * 9;
              const amp = 6 - index * 0.7;
              return (
                <Path
                  key={index}
                  d={`M-10 ${y} C 30 ${y - amp}, 50 ${y + amp}, 80 ${y} S 130 ${y - amp}, 170 ${y}`}
                  stroke={index === 1 ? bright : index < 3 ? stroke : dim}
                  strokeWidth={index === 1 ? 0.9 : 0.5}
                  fill="none"
                />
              );
            })}
            <Circle cx={124} cy={26} r={1.6} fill={bright} />
          </G>
        ) : motif === 'grid' ? (
          <G>
            {Array.from({ length: 12 }, (_, index) => (
              <Line key={`v${index}`} x1={index * 15} y1={0} x2={index * 15} y2={90} stroke={dim} strokeWidth={0.35} />
            ))}
            {Array.from({ length: 6 }, (_, index) => (
              <Line key={`h${index}`} x1={0} y1={index * 18} x2={160} y2={index * 18} stroke={dim} strokeWidth={0.35} />
            ))}
            <Rect x={offset + 30} y={22} width={22} height={22} stroke={stroke} strokeWidth={0.7} fill="#111111" />
            <Line x1={offset + 20} y1={72} x2={offset + 90} y2={22} stroke={bright} strokeWidth={0.7} />
            <Circle cx={offset + 90} cy={22} r={2} fill={bright} />
          </G>
        ) : motif === 'peak' ? (
          <G>
            <Path d="M0 74 L34 40 L54 58 L82 22 L116 60 L136 46 L160 70 V90 H0 Z" fill="#101010" stroke={stroke} strokeWidth={0.5} />
            <Path d="M0 78 L40 50 L70 72 L104 40 L132 66 L160 52" stroke={dim} strokeWidth={0.6} fill="none" />
            <Circle cx={112} cy={20} r={7} stroke={bright} strokeWidth={0.6} fill="none" />
          </G>
        ) : (
          <G>
            {[30, 24, 18, 12].map((r, index) => (
              <Circle
                key={r}
                cx={80 + index * 3}
                cy={45 - index * 2}
                r={r}
                stroke={index === 0 ? stroke : index === 3 ? bright : dim}
                strokeWidth={0.6}
                fill="none"
              />
            ))}
            <Line x1={80} y1={8} x2={80} y2={82} stroke={dim} strokeWidth={0.4} />
          </G>
        )}
        {dots.map((dot, index) => (
          <Circle key={index} cx={dot.x} cy={dot.y} r={dot.r} fill={colors.text} opacity={dot.o} />
        ))}
      </Svg>
    </View>
  );
}

export const artworkRadius = radius.md;
