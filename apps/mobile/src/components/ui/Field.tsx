import React from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Text } from './Text';

export interface FieldProps extends TextInputProps {
  label?: string;
  error?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  containerStyle?: object;
}

export function Field({ label, error, left, right, containerStyle, style, multiline, ...rest }: FieldProps) {
  return (
    <View style={[{ gap: 8 }, containerStyle]}>
      {label ? (
        <Text variant="caption" color={colors.textMuted}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.shell,
          {
            borderColor: error ? colors.danger : colors.line,
            alignItems: multiline ? 'flex-start' : 'center',
            height: multiline ? undefined : 46,
            paddingVertical: multiline ? 12 : 0,
          },
        ]}
      >
        {left ? <View style={{ marginRight: 10 }}>{left}</View> : null}
        <TextInput
          {...rest}
          multiline={multiline}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.text}
          style={[
            styles.input,
            multiline ? { minHeight: 88, textAlignVertical: 'top' } : null,
            style,
          ]}
        />
        {right ? <View style={{ marginLeft: 10 }}>{right}</View> : null}
      </View>
      {error ? (
        <Text variant="caption" color={colors.danger}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
    padding: 0,
  },
});
