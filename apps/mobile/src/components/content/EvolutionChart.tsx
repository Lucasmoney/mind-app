import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { fonts, radius } from '@/design/tokens';
import { Text } from '@/components/ui/Text';

interface BarDatum {
  label: string;
  value: number;
}

interface MinimalBarChartProps {
  data: BarDatum[];
  height?: number;
  unit?: string;
  emptyLabel?: string;
}

export function MinimalBarChart({
  data,
  height = 112,
  unit = '',
  emptyLabel = 'Sem atividade registrada',
}: MinimalBarChartProps) {
  const [width, setWidth] = useState(300);

  const hasData = data.length > 0 && data.some((item) => item.value > 0);
  const maxValue = useMemo(
    () => Math.max(1, ...data.map((item) => (Number.isFinite(item.value) ? item.value : 0))),
    [data],
  );
  const peakIndex = useMemo(() => {
    let bestIdx = -1;
    let bestVal = 0;
    data.forEach((item, index) => {
      if (item.value > bestVal) {
        bestVal = item.value;
        bestIdx = index;
      }
    });
    return bestIdx;
  }, [data]);

  if (!hasData) {
    return (
      <View style={[styles.emptyWrap, { height }]}>
        <View style={styles.emptyBaseline} />
        <Text variant="caption" color="#8A8A8A">
          {emptyLabel}
        </Text>
      </View>
    );
  }

  const plotHeight = Math.max(48, height - 28);
  const slotWidth = width / Math.max(1, data.length);
  const barWidth = Math.max(4, Math.min(18, slotWidth * 0.44));
  const unitSuffix = unit ? ` ${unit}` : '';

  return (
    <View style={styles.wrap}>
      <View style={styles.peakRow}>
        <Text variant="micro" color="#8A8A8A">
          PICO DO PERÍODO
        </Text>
        <Text variant="caption" color="#FFFFFF" style={styles.tabular}>
          {maxValue}
          {unitSuffix}
        </Text>
      </View>

      <View
        style={{ width: '100%' }}
        onLayout={(event) => {
          const measured = Math.round(event.nativeEvent.layout.width);
          if (measured > 0 && measured !== width) {
            setWidth(measured);
          }
        }}
      >
        <Svg width={width} height={plotHeight + 2} fill="none">
          <Line x1={0} y1={plotHeight} x2={width} y2={plotHeight} stroke="#1A1A1A" strokeWidth={1} />
          {data.map((item, index) => {
            const safeVal = Math.max(0, Number.isFinite(item.value) ? item.value : 0);
            const ratio = safeVal / maxValue;
            const barH = safeVal > 0 ? Math.max(4, Math.round(ratio * (plotHeight - 8))) : 2;
            const x = Math.round(index * slotWidth + (slotWidth - barWidth) / 2);
            const y = plotHeight - barH;
            const isPeak = index === peakIndex;
            const fill = safeVal === 0 ? '#1F1F1F' : isPeak ? '#FFFFFF' : '#4A4A4A';

            return (
              <Rect
                key={`${item.label}-${index}`}
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx={1.5}
                fill={fill}
              />
            );
          })}
        </Svg>

        <View style={styles.labelsRow}>
          {data.map((item, index) => (
            <Text
              key={`lbl-${item.label}-${index}`}
              numberOfLines={1}
              align="center"
              style={[
                styles.axisLabel,
                {
                  width: slotWidth,
                  color: index === peakIndex ? '#C4C4C4' : '#8A8A8A',
                },
              ]}
            >
              {item.label}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

interface MinimalSparklineProps {
  values: number[];
  labels?: string[];
  height?: number;
  emptyLabel?: string;
}

export function MinimalSparkline({
  values,
  labels,
  height = 84,
  emptyLabel = 'Sem tendência registrada',
}: MinimalSparklineProps) {
  const [width, setWidth] = useState(300);

  const valid = values.length > 0 && values.some((value) => Number.isFinite(value) && value > 0);
  if (!valid) {
    return (
      <View style={[styles.emptyWrap, { height }]}>
        <View style={styles.emptyBaseline} />
        <Text variant="caption" color="#8A8A8A">
          {emptyLabel}
        </Text>
      </View>
    );
  }

  const safeValues = values.map((v) => (Number.isFinite(v) ? v : 0));
  const minVal = Math.min(...safeValues);
  const maxVal = Math.max(...safeValues);
  const span = Math.max(1, maxVal - minVal);
  const padX = 8;
  const padY = 10;
  const plotHeight = Math.max(36, height - (labels?.length ? 22 : 6));

  const points = safeValues.map((value, index) => {
    const x =
      safeValues.length === 1
        ? width / 2
        : padX + (index / (safeValues.length - 1)) * Math.max(1, width - padX * 2);
    const normalized = maxVal === minVal ? 0.5 : (value - minVal) / span;
    const y = padY + (1 - normalized) * Math.max(1, plotHeight - padY * 2);
    return { x, y };
  });

  const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <View
      style={{ width: '100%' }}
      onLayout={(event) => {
        const measured = Math.round(event.nativeEvent.layout.width);
        if (measured > 0 && measured !== width) {
          setWidth(measured);
        }
      }}
    >
      <Svg width={width} height={plotHeight} fill="none">
        <Line x1={0} y1={padY} x2={width} y2={padY} stroke="#161616" strokeWidth={0.8} />
        <Line x1={0} y1={plotHeight / 2} x2={width} y2={plotHeight / 2} stroke="#161616" strokeWidth={0.8} />
        <Line x1={0} y1={plotHeight - padY} x2={width} y2={plotHeight - padY} stroke="#1A1A1A" strokeWidth={0.9} />

        {points.length > 1 ? (
          <Polyline
            points={polylinePoints}
            stroke="#FFFFFF"
            strokeWidth={1.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="none"
          />
        ) : null}

        {points.map((point, index) => {
          const isLast = index === points.length - 1;
          return (
            <Circle
              key={index}
              cx={point.x}
              cy={point.y}
              r={isLast ? 3 : 2.2}
              fill={isLast ? '#FFFFFF' : '#000000'}
              stroke="#FFFFFF"
              strokeWidth={1.2}
            />
          );
        })}
      </Svg>

      {labels && labels.length > 0 ? (
        <View style={styles.sparkLabels}>
          <Text style={styles.axisLabel} color="#8A8A8A">
            {labels[0]}
          </Text>
          {labels.length > 2 ? (
            <Text style={styles.axisLabel} color="#8A8A8A">
              {labels[Math.floor(labels.length / 2)]}
            </Text>
          ) : null}
          {labels.length > 1 ? (
            <Text style={styles.axisLabel} color="#C4C4C4">
              {labels[labels.length - 1]}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  peakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tabular: {
    fontFamily: fonts.medium,
    fontVariant: ['tabular-nums'],
  },
  labelsRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  sparkLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  axisLabel: {
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 13,
    fontVariant: ['tabular-nums'],
  },
  emptyWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0A0A0A',
    borderWidth: 1,
    borderColor: '#1F1F1F',
    borderRadius: radius.md,
    paddingHorizontal: 16,
  },
  emptyBaseline: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 18,
    height: 1,
    backgroundColor: '#1A1A1A',
  },
});
