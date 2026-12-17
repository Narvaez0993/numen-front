import { Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BottomSheet, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';

export type RadioOption<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  visible: boolean;
  title: string;
  options: readonly RadioOption<T>[];
  value: T | null;
  onChange: (next: T) => void;
  onClose: () => void;
  /** One quiet line under the options. */
  footnote?: string;
};

/**
 * A short, closed list where exactly one answer holds — when to be reminded, at
 * what hour. It rises from the bottom and closes on the pick, like every other
 * picker in the app; it has no search because nobody searches five options.
 */
export function RadioSheet<T extends string>({
  visible,
  title,
  options,
  value,
  onChange,
  onClose,
  footnote,
}: Props<T>) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeight="74%" showClose={false}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          paddingHorizontal: 24,
          paddingTop: 16,
          paddingBottom: 4,
        }}
      >
        <Text style={{ fontSize: 15, fontWeight: '500' }}>{title}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text color={theme.colors.textTertiary} style={{ fontSize: 12.5 }}>
            {t('common.close')}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 26, paddingBottom: 30 }}
        showsVerticalScrollIndicator={false}
      >
        {options.map((option, index) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, checked: selected }}
              onPress={() => {
                onChange(option.value);
                onClose();
              }}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 50,
                borderBottomWidth: index === options.length - 1 ? 0 : 1,
                borderBottomColor: theme.colors.borderSubtle,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 14.5 }}>
                {option.label}
              </Text>
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  borderWidth: selected ? 6 : 1.5,
                  borderColor: selected ? theme.palette.acc : theme.colors.textTertiary,
                }}
              />
            </Pressable>
          );
        })}
        {footnote ? (
          <Text
            color={theme.colors.textTertiary}
            style={{ fontSize: 12, lineHeight: 17, paddingTop: 14 }}
          >
            {footnote}
          </Text>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}
