import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { palette } from '@/constants/app-theme';

export function AppButton({ label, onPress, disabled = false, variant = 'primary', style }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
  style?: StyleProp<ViewStyle>;
}) {
  return <Pressable
    accessibilityRole="button"
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [styles.button, variant === 'secondary' && styles.secondary, style, (pressed || disabled) && styles.dimmed]}>
    <Text style={[styles.label, variant === 'secondary' && styles.secondaryLabel]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { minHeight: 48, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.primary },
  secondary: { backgroundColor: palette.primarySoft, borderWidth: 1, borderColor: '#D7E1ED' },
  label: { fontSize: 16, fontWeight: '600', color: palette.surface, textAlign: 'center' },
  secondaryLabel: { color: palette.primary }, dimmed: { opacity: 0.5 },
});
