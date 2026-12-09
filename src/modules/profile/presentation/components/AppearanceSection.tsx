import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import {
  useTheme,
  useThemePreference,
  type ThemePreference,
} from '@/shared/presentation/theme';

import { GroupLabel as Label } from './GroupLabel';

const MODES: ThemePreference[] = ['auto', 'dark', 'light'];

/**
 * Night, day, or follow the phone. The only appearance choice the app offers:
 * the accent is always violet, the colour of the logo and the splash.
 */
export function AppearanceModes() {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const preference = useThemePreference((s) => s.mode);
  const setMode = useThemePreference((s) => s.setMode);

  return (
    <View>
      <Label>{t('profile.appearance.title')}</Label>
      <View
        style={{
          flexDirection: 'row',
          gap: 6,
          padding: 3,
          borderRadius: 15,
          backgroundColor: theme.colors.bgSurface,
          marginBottom: 20,
        }}
      >
        {MODES.map((option) => {
          const active = preference === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => setMode(option)}
              style={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: active ? theme.colors.bgElevated : 'transparent',
              }}
            >
              <Text
                color={active ? theme.colors.textPrimary : theme.colors.textTertiary}
                style={{ fontSize: 12.5, fontWeight: '500' }}
              >
                {t(`profile.appearance.mode.${option}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
