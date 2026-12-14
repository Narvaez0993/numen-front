import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { WrongPasswordError } from '@/modules/auth/domain';
import { useDeleteAccount } from '@/modules/auth/presentation';
import {
  FieldLabel,
  SheetHeaderButton,
  SheetShell,
  Text,
} from '@/shared/presentation/components';
import { useKeyboardInset } from '@/shared/presentation/hooks/useKeyboardInset';
import { useTheme } from '@/shared/presentation/theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** The account is gone and the session cleared: the caller drops what else it kept. */
  /** `userId`: the account that was deleted. */
  onDeleted: (userId: string | null) => void;
};

/**
 * «Eliminar tu cuenta»: the one irreversible thing in the app, so it asks for the
 * password and says what goes. A wrong password or a failed request keeps the sheet
 * open, because closing it would read as «done».
 */
export function DeleteAccountSheet({ visible, onClose, onDeleted }: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const lift = useKeyboardInset();
  const [password, setPassword] = useState('');
  const remove = useDeleteAccount({ onSuccess: onDeleted });

  // Every opening starts clean, so a password typed last time is never still there.
  const [openedFor, setOpenedFor] = useState(visible);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) {
      setPassword('');
      remove.reset();
    }
  }

  const ready = password.length > 0 && !remove.isPending;
  const failure = remove.isError
    ? remove.error instanceof WrongPasswordError
      ? t('profile.deleteAccount.errors.wrongPassword')
      : t('auth.login.errors.generic')
    : null;

  const submit = () => {
    if (ready) remove.mutate({ password });
  };

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      fitContent
      keyboardInset={lift.inset}
      onLayout={lift.onLayout}
      header={
        <>
          <SheetHeaderButton icon="x" label={t('common.close')} onPress={onClose} />
          <Text style={{ flex: 1, fontSize: 16, fontWeight: '500' }}>
            {t('profile.deleteAccount.title')}
          </Text>
        </>
      }
    >
      <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
        <Text
          color={theme.colors.textSecondary}
          style={{ fontSize: 14, lineHeight: 21, marginBottom: 20 }}
        >
          {t('profile.deleteAccount.body')}
        </Text>
        <FieldLabel label={t('profile.deleteAccount.passwordLabel')} />
        <TextInput
          accessibilityLabel={t('profile.deleteAccount.passwordLabel')}
          value={password}
          onChangeText={(text) => {
            if (remove.isError) remove.reset();
            setPassword(text);
          }}
          secureTextEntry
          autoFocus
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          placeholder={t('auth.login.passwordPlaceholder')}
          placeholderTextColor={theme.colors.textTertiary}
          style={{
            height: 48,
            borderRadius: 14,
            paddingHorizontal: 16,
            fontSize: 16,
            color: theme.colors.textPrimary,
            backgroundColor: theme.colors.bgFloat,
            borderWidth: 1,
            borderColor: failure ? theme.colors.accentCoral : theme.colors.borderSubtle,
          }}
        />
        <View style={{ minHeight: 30, justifyContent: 'center' }}>
          {failure ? (
            <Text color={theme.colors.accentCoral} style={{ fontSize: 12.5 }}>
              {failure}
            </Text>
          ) : null}
        </View>
      </View>

      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 4,
          paddingBottom: lift.raised ? 10 : 16,
          gap: 4,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('profile.deleteAccount.submit')}
          accessibilityState={{ disabled: !ready, busy: remove.isPending }}
          disabled={!ready}
          onPress={submit}
          style={({ pressed }) => ({
            height: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colors.accentCoral,
            opacity: ready ? (pressed ? 0.88 : 1) : 0.4,
          })}
        >
          {remove.isPending ? (
            <ActivityIndicator color={theme.colors.bgBase} />
          ) : (
            <Text
              color={theme.colors.bgBase}
              style={{ fontSize: 14.5, fontWeight: '600' }}
            >
              {t('profile.deleteAccount.submit')}
            </Text>
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          disabled={remove.isPending}
          style={({ pressed }) => ({
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text color={theme.colors.textSecondary} style={{ fontSize: 14 }}>
            {t('common.cancel')}
          </Text>
        </Pressable>
      </View>
    </SheetShell>
  );
}
