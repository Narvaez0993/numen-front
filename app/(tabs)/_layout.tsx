import { Tabs, usePathname } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useAgentFeed } from '@/modules/assistant/presentation/hooks/useAgentFeed';
import { NewCapSheet } from '@/modules/budgets/presentation/components/NewCapSheet';
import { ExpenseSheet } from '@/modules/expenses/presentation/components/ExpenseSheet';
import { OfflineChip } from '@/modules/expenses/presentation/components/OfflineChip';
import { Icon } from '@/shared/presentation/components';
import { useCaptureFabCompact } from '@/shared/presentation/hooks/useCaptureFab';
import { GlassTabBar } from '@/shared/presentation/components/GlassTabBar';
import { useTheme } from '@/shared/presentation/theme';
import { toIsoDate } from '@/shared/presentation/utils/dates';

export default function TabsLayout() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const pathname = usePathname();
  const setFabRoute = useCaptureFabCompact((state) => state.setActive);
  useEffect(() => {
    setFabRoute(pathname);
  }, [pathname, setFabRoute]);
  const today = useMemo(() => toIsoDate(new Date()), []);
  // Same query Home's Resúmenes ring and notice read — one fetch, three
  // surfaces. The dot sits on HOME because that is where the agent delivers;
  // on the chat it promised something the conversation no longer holds.
  const feed = useAgentFeed(today);
  const unseen = (feed.data?.unseenCount ?? 0) > 0;

  // Hide FAB on assistant per the brief
  const hideFab = pathname.endsWith('/assistant');

  return (
    <>
      <Tabs
        tabBar={(props) => <GlassTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: theme.colors.bgBase },
          tabBarActiveTintColor: theme.palette.acc2,
          tabBarInactiveTintColor: theme.colors.textTertiary,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.home'),
            tabBarIcon: ({ color, size }) => (
              <View>
                <Icon name="tab-inicio" size={size} stroke={1.9} color={color} />
                {unseen ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: -1,
                      right: -5,
                      width: 7,
                      height: 7,
                      borderRadius: 3.5,
                      backgroundColor: theme.palette.acc2,
                    }}
                  />
                ) : null}
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="movements"
          options={{
            title: t('tabs.movements'),
            tabBarIcon: ({ color, size }) => (
              <Icon name="tab-movimientos" size={size} stroke={1.9} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="budgets"
          options={{
            title: t('tabs.budgets'),
            tabBarIcon: ({ color, size }) => (
              <Icon name="tab-presupuesto" size={size} stroke={1.9} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="assistant"
          options={{
            title: t('tabs.assistant'),
            // The chat takes the whole height; its back arrow is the way out.
            tabBarStyle: { display: 'none' },
            tabBarIcon: ({ color, size }) => (
              <Icon name="tab-chat" size={size} stroke={1.9} color={color} />
            ),
          }}
        />
      </Tabs>
      {/* The + is the capture's microphone, so it lives with the capture. */}
      <ExpenseSheet showFab={!hideFab} />
      {/* Offline, or captures waiting: hidden wherever the tab bar is. */}
      <OfflineChip hidden={hideFab} />
      <NewCapSheet />
    </>
  );
}
