import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Aurora, Icon, InkButton, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';

import { syncDetected } from '../hooks/useDetected';
import { useKeepAlive } from '../hooks/useKeepAlive';
import { useNoticeAccessState } from '../hooks/useNoticeAccessState';

/**
 * What turning this on means, said before the system asks.
 *
 * Android's own screen for this permission is written to scare, and it should
 * be: it is a wide permission. So the person reads here, in three plain lines,
 * what Deshka does with it and what it leaves alone, and only then goes there.
 *
 * On phones that close background apps there is a second step once the reading
 * is on: letting Deshka start by itself. It is one more line of the same list,
 * and the button takes its turn at the bottom until the person says it is done.
 */
export function BankNoticesScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const access = useNoticeAccessState();
  const keepAlive = useKeepAlive();
  if (access.granted) syncDetected();

  const lines = ['reads', 'ignores', 'asks'] as const;

  return (
    <Aurora>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 22, paddingBottom: 12 }}>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={() => router.back()}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.bgFloat,
              borderWidth: 1,
              borderColor: theme.colors.borderSubtle,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Icon
              name="arrow-left"
              size={16}
              stroke={2}
              color={theme.colors.textSecondary}
            />
          </Pressable>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: 28, paddingBottom: 16 }}
          showsVerticalScrollIndicator={false}
        >
          <Text style={{ fontSize: 30, fontWeight: '600', letterSpacing: -0.8 }}>
            {t('detected.setup.title')}
          </Text>
          <View style={{ marginTop: 28, gap: 22 }}>
            {lines.map((line) => (
              <View key={line} style={{ gap: 4 }}>
                <Text style={{ fontSize: 16, fontWeight: '500' }}>
                  {t(`detected.setup.${line}.title`)}
                </Text>
                <Text color={theme.colors.textSecondary} style={{ fontSize: 14.5 }}>
                  {t(`detected.setup.${line}.sub`)}
                </Text>
              </View>
            ))}
            {keepAlive.step !== 'hidden' ? (
              <View testID="keep-alive-step" style={{ gap: 4 }}>
                <Text style={{ fontSize: 16, fontWeight: '500' }}>
                  {t('detected.setup.keepAlive.title')}
                </Text>
                <Text color={theme.colors.textSecondary} style={{ fontSize: 14.5 }}>
                  {t('detected.setup.keepAlive.sub')}
                </Text>
              </View>
            ) : null}
          </View>
        </ScrollView>

        {access.granted && keepAlive.step === 'todo' ? (
          <>
            <InkButton
              label={t('detected.setup.keepAlive.open')}
              onPress={keepAlive.openSettings}
            />
            <Pressable
              accessibilityRole="button"
              onPress={keepAlive.confirm}
              style={({ pressed }) => ({
                minHeight: 48,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text color={theme.colors.textSecondary} style={{ fontSize: 14.5 }}>
                {t('detected.setup.keepAlive.done')}
              </Text>
            </Pressable>
          </>
        ) : access.granted ? (
          <>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                minHeight: 52,
              }}
            >
              <Icon name="check" size={18} stroke={2.4} color={theme.palette.acc} />
              <Text style={{ fontSize: 15.5, fontWeight: '500' }}>
                {t('detected.setup.on')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={access.openSettings}
              style={({ pressed }) => ({
                minHeight: 48,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text color={theme.colors.textSecondary} style={{ fontSize: 14.5 }}>
                {t('detected.setup.turnOff')}
              </Text>
            </Pressable>
          </>
        ) : (
          <>
            <InkButton label={t('detected.setup.turnOn')} onPress={access.openSettings} />
            <Text
              color={theme.colors.textSecondary}
              style={{ fontSize: 13, textAlign: 'center', minHeight: 48, paddingTop: 12 }}
            >
              {t('detected.setup.next')}
            </Text>
          </>
        )}
      </SafeAreaView>
    </Aurora>
  );
}
