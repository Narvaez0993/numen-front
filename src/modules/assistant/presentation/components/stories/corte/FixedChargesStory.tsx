import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { FixedChargesSlide } from '../../../../domain/types/AgentFeed';
import { initial } from '../../../utils/storyFormat';
import { useMotionOn } from '../StoryContext';
import { CountUp, Enter } from '../motion';
import { Kicker, Lead, StoryBody } from './parts';

/** Six rows fit; past that the rest is a count. */
const MAX_ROWS = 6;
/** When «Al mes» turns into «Al año» — the boards' beat. */
const YEAR_AT = 1;

/**
 * 7 · What charges itself. The number starts as the month and, a second later,
 * keeps counting until it is the year — the same charges, said the way that
 * makes them felt. Then the charges themselves, the new one tagged.
 */
export function FixedChargesStory({ slide }: { slide: FixedChargesSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const on = useMotionOn();
  const [yearly, setYearly] = useState(!on);

  useEffect(() => {
    if (!on) {
      setYearly(true);
      return;
    }
    setYearly(false);
    const timer = setTimeout(() => setYearly(true), YEAR_AT * 1000);
    return () => clearTimeout(timer);
  }, [on]);

  const shown = slide.items.slice(0, MAX_ROWS);
  const hidden = slide.items.length - shown.length;
  const bigStyle = { fontSize: 52, fontWeight: '600' as const, letterSpacing: -2 };

  return (
    <StoryBody gap={16}>
      <Kicker>{t('assistant.corte.stories.fixed.kicker')}</Kicker>
      <View style={{ gap: 2, marginTop: 4 }}>
        <Enter kind="fade" at={0.3} dur={0.4}>
          <Text color={theme.colors.textTertiary} style={{ fontSize: 15 }}>
            {yearly
              ? t('assistant.corte.stories.fixed.perYear')
              : t('assistant.corte.stories.fixed.perMonth')}
          </Text>
        </Enter>
        <Enter kind="blur" at={0.3} dur={0.6}>
          {yearly ? (
            <CountUp
              key="year"
              from={on ? slide.monthlyTotal : 0}
              to={slide.yearlyTotal}
              dur={1.3}
              haptic
              style={bigStyle}
            />
          ) : (
            <CountUp
              key="month"
              to={slide.monthlyTotal}
              at={0.3}
              dur={0.6}
              style={bigStyle}
            />
          )}
        </Enter>
      </View>
      <Lead text={slide.text} at={1.9} />
      <View>
        {shown.map((item, k) => (
          <Enter key={`${item.name}-${k}`} kind="slide" at={2.2 + k * 0.1}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 9,
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.borderSubtle,
              }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: withAlpha(theme.colors.textPrimary, 0.08),
                }}
              >
                <Text
                  color={theme.colors.textSecondary}
                  style={{ fontSize: 14, fontWeight: '600' }}
                >
                  {initial(item.name)}
                </Text>
              </View>
              <View
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}
              >
                <Text numberOfLines={1} style={{ fontSize: 15, flexShrink: 1 }}>
                  {item.name}
                </Text>
                {item.isNew ? (
                  <Enter kind="pop" at={3.4}>
                    <View
                      style={{
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        borderRadius: 999,
                        backgroundColor: withAlpha(theme.palette.acc, 0.16),
                      }}
                    >
                      <Text color={theme.palette.acc} style={{ fontSize: 11 }}>
                        {t('assistant.corte.stories.fixed.new')}
                      </Text>
                    </View>
                  </Enter>
                ) : null}
              </View>
              <Text tabular style={{ fontSize: 15 }}>
                {formatMoney(item.amount)}
              </Text>
            </View>
          </Enter>
        ))}
        {hidden > 0 ? (
          <Enter kind="fade" at={2.2 + shown.length * 0.1 + 0.3}>
            <Text
              color={theme.colors.textTertiary}
              style={{ fontSize: 13, marginTop: 10 }}
            >
              {t('assistant.corte.stories.fixed.more', { count: hidden })}
            </Text>
          </Enter>
        ) : null}
      </View>
    </StoryBody>
  );
}
