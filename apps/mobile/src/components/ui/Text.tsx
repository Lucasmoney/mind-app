import { StyleSheet, Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { colors, fonts, type } from '@/design/tokens';

export type TextVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyStrong'
  | 'small'
  | 'caption'
  | 'micro'
  | 'label';

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: string;
  align?: 'auto' | 'left' | 'right' | 'center' | 'justify';
  uppercase?: boolean;
}

const variants: Record<TextVariant, { fontSize: number; fontFamily: string; letterSpacing?: number; lineHeight: number }> = {
  display: { fontSize: type.display, fontFamily: fonts.regular, lineHeight: 40, letterSpacing: -0.8 },
  title: { fontSize: type.title, fontFamily: fonts.regular, lineHeight: 32, letterSpacing: -0.4 },
  heading: { fontSize: type.heading, fontFamily: fonts.medium, lineHeight: 26, letterSpacing: -0.2 },
  subheading: { fontSize: type.subheading, fontFamily: fonts.medium, lineHeight: 24 },
  body: { fontSize: type.body, fontFamily: fonts.regular, lineHeight: 22 },
  bodyStrong: { fontSize: type.body, fontFamily: fonts.medium, lineHeight: 22 },
  small: { fontSize: type.small, fontFamily: fonts.regular, lineHeight: 19 },
  caption: { fontSize: type.caption, fontFamily: fonts.regular, lineHeight: 17 },
  micro: { fontSize: type.micro, fontFamily: fonts.medium, lineHeight: 14, letterSpacing: 1.2 },
  label: { fontSize: type.caption, fontFamily: fonts.medium, lineHeight: 16, letterSpacing: 3 },
};

/** The only text primitive. Keeps type consistent across the whole app. */
export function Text({
  variant = 'body',
  color = colors.text,
  align,
  uppercase,
  style,
  ...rest
}: TextProps) {
  const v = variants[variant];
  return (
    <RNText
      {...rest}
      allowFontScaling
      maxFontSizeMultiplier={1.8}
      style={[
        styles.base,
        {
          fontSize: v.fontSize,
          fontFamily: v.fontFamily,
          lineHeight: v.lineHeight,
          letterSpacing: v.letterSpacing,
          color,
          textAlign: align,
        },
        uppercase ? styles.uppercase : null,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  uppercase: {
    textTransform: 'uppercase',
  },
});
