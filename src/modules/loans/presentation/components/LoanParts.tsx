import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Icon, Text, Toast } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';

import { useLoansStore } from '../stores/useLoansStore';

/** The top of every loan screen: back, and at most one quiet action. */
export function LoanHeader({
  action,
  onAction,
}: {
  action?: string;
  onAction?: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  return (
    <View
      style={{
        height: 56,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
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
        <Icon name="arrow-left" size={16} stroke={2} color={theme.colors.textSecondary} />
      </Pressable>
      {action && onAction ? (
        <Pressable
          testID="loan-header-action"
          accessibilityRole="button"
          onPress={onAction}
          hitSlop={8}
          style={({ pressed }) => ({
            minHeight: 44,
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text color={theme.palette.acc2} style={{ fontSize: 14.5 }}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A small uppercase label, the same one Home uses over its figures. */
export function Caption({ children }: { children: string }) {
  const { theme } = useTheme();
  return (
    <Text
      color={theme.colors.textSecondary}
      style={{ fontSize: 11, letterSpacing: 2.2, fontWeight: '500' }}
    >
      {children.toUpperCase()}
    </Text>
  );
}

/** One line of a payment: a dot, what it is, how much. */
export function PartRow({
  color,
  label,
  value,
}: {
  color: string;
  label: string;
  value: string;
}) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 30 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text color={theme.colors.textSecondary} style={{ flex: 1, fontSize: 14 }}>
        {label}
      </Text>
      <Text tabular style={{ fontSize: 14 }}>
        {value}
      </Text>
    </View>
  );
}

/** A plain line of text that leads somewhere: no box, like Home's notices. */
export function TextLink({
  label,
  onPress,
  testID,
}: {
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4, right: 12 }}
      style={({ pressed }) => ({
        alignSelf: 'flex-start',
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: theme.palette.acc,
        }}
      />
      <Text
        color={theme.palette.acc3}
        style={{ flexShrink: 1, fontSize: 14, fontWeight: '500' }}
      >
        {label}
      </Text>
      <Icon name="chevron-right" size={13} stroke={2} color={theme.palette.acc3} />
    </Pressable>
  );
}

/** A quiet second action under the main button. */
export function QuietButton({
  label,
  onPress,
  color,
  testID,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  testID?: string;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text color={color ?? theme.colors.textSecondary} style={{ fontSize: 14.5 }}>
        {label}
      </Text>
    </Pressable>
  );
}

type Line = { balances: readonly number[]; faint?: boolean };

/** What is owed over time. The faint line is «if nothing changes». */
export function BalanceChart({
  start,
  lines,
  months,
  width,
  height = 110,
  labels,
}: {
  start: number;
  lines: Line[];
  months: number;
  width: number;
  height?: number;
  labels: [string, string, string];
}) {
  const { theme } = useTheme();
  const top = Math.max(start, ...lines.flatMap((line) => line.balances), 1);
  const span = Math.max(months, 1);
  const path = (balances: readonly number[]) => {
    const points = [start, ...balances];
    const step = Math.max(1, Math.floor(points.length / 60));
    return points
      .map((value, index) => ({ value, index }))
      .filter(({ index }) => index % step === 0 || index === points.length - 1)
      .map(
        ({ value, index }, order) =>
          `${order === 0 ? 'M' : 'L'}${((index / span) * width).toFixed(1)},${(
            height -
            (value / top) * (height - 6)
          ).toFixed(1)}`,
      )
      .join(' ');
  };
  return (
    <View>
      <Svg width={width} height={height}>
        <Path d={`M0,${height - 0.5} H${width}`} stroke={theme.colors.borderSubtle} />
        {lines.map((line, index) => (
          <Path
            key={index}
            d={path(line.balances)}
            fill="none"
            stroke={line.faint ? theme.colors.textTertiary : theme.palette.acc}
            strokeWidth={line.faint ? 1.5 : 2.5}
            strokeDasharray={line.faint ? '4 5' : undefined}
            strokeLinecap="round"
          />
        ))}
      </Svg>
      <View
        style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}
      >
        {labels.map((label, index) => (
          <Text key={index} color={theme.colors.textTertiary} style={{ fontSize: 11.5 }}>
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** The message a loan screen shows after something was done, or could not be. */
export function LoanFlash() {
  const flash = useLoansStore((state) => state.flash);
  const say = useLoansStore((state) => state.say);
  return (
    <Toast visible={flash !== null} message={flash ?? ''} onDismiss={() => say(null)} />
  );
}
