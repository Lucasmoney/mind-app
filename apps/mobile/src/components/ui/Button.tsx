import React from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type ViewStyle } from 'react-native';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<PressableProps, 'style'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  fullWidth?: boolean;
  style?: ViewStyle;
}

const heights: Record<ButtonSize, number> = { sm: 34, md: 44, lg: 52 };

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  icon,
  fullWidth,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const palette = {
    primary: { background: colors.text, border: colors.text, text: colors.black },
    secondary: { background: colors.transparent, border: colors.lineStrong, text: colors.text },
    ghost: { background: colors.transparent, border: colors.transparent, text: colors.textMuted },
    danger: { background: colors.transparent, border: colors.danger, text: colors.danger },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      {...rest}
      style={({ pressed }) => [
        styles.base,
        {
          height: heights[size],
          backgroundColor: palette.background,
          borderColor: palette.border,
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          paddingHorizontal: size === 'sm' ? 14 : 20,
        },
        style,
      ]}
    >
      {icon ? <View style={{ marginRight: 8 }}>{icon}</View> : null}
      <Text
        style={{
          fontFamily: fonts.medium,
          fontSize: size === 'sm' ? 13 : 15,
          color: palette.text,
          letterSpacing: 0.1,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    gap: space.xs,
  },
});
