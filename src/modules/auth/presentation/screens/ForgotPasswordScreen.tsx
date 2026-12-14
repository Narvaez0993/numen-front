import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { OnbField } from '@/modules/onboarding/presentation/components/OnbField';
import { OnbFrame } from '@/modules/onboarding/presentation/components/OnbFrame';
import { OnbHeadline } from '@/modules/onboarding/presentation/components/OnbHeadline';
import { OnbTopBar } from '@/modules/onboarding/presentation/components/OnbTopBar';
import type { DomainError } from '@/shared/domain';
import { InkButton, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';

import type { AuthSessionDTO } from '../../application';
import { Email, Password } from '../../domain';
import { CodeInput } from '../components/CodeInput';
import { useForgotPassword } from '../hooks/useForgotPassword';
import { useResetPassword } from '../hooks/useResetPassword';
import { RESEND_COOLDOWN_SECONDS } from '../resendCooldown';

const CODE_LENGTH = 6;

const ERROR_KEY: Record<string, string> = {
  'auth.verification_code_invalid': 'auth.verify.errors.invalid',
  'auth.verification_code_expired': 'auth.verify.errors.expired',
  'auth.verification_attempts_exceeded': 'auth.verify.errors.tooManyAttempts',
  'auth.resend_cooldown': 'auth.verify.errors.cooldown',
  'auth.weak_password': 'auth.login.errors.passwordTooShort',
  'auth.email_delivery_failed': 'auth.errors.emailDelivery',
};

/** The domain's own rules, so this screen never disagrees with signup. */
function accepts(create: (raw: string) => unknown, raw: string): boolean {
  try {
    create(raw);
    return true;
  } catch {
    return false;
  }
}

type Props = {
  /** What was already typed on the login screen, if anything. */
  email?: string;
  onBack?: () => void;
  onReset: (session: AuthSessionDTO) => void;
};

/**
 * «Recupera tu contraseña»: one screen, two steps. First the address, which gets
 * a code; then the code and the new password, which signs the person back in.
 *
 * It is the same frame, headline and button as login and verify. The code step
 * uses the system keyboard because it also holds a password field.
 */
export function ForgotPasswordScreen({
  email: initialEmail = '',
  onBack,
  onReset,
}: Props) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [remaining, setRemaining] = useState(0);

  const forgot = useForgotPassword({
    onSuccess: () => {
      setStep('code');
      setRemaining(RESEND_COOLDOWN_SECONDS);
    },
  });
  const reset = useResetPassword({ onSuccess: onReset });

  useEffect(() => {
    if (remaining <= 0) return;
    const id = setInterval(() => setRemaining((r) => (r <= 1 ? 0 : r - 1)), 1000);
    return () => clearInterval(id);
  }, [remaining]);

  const address = email.trim();
  const emailReady = accepts(Email.create, address);
  const codeReady = code.length === CODE_LENGTH && accepts(Password.create, password);

  const requestCode = () => {
    if (!emailReady || forgot.isPending) return;
    forgot.reset();
    forgot.mutate({ email: address });
  };

  const resendCode = () => {
    forgot.reset();
    forgot.mutate(
      { email: address },
      {
        onSuccess: () =>
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
      },
    );
  };

  const changePassword = () => {
    if (!codeReady || reset.isPending) return;
    reset.mutate({ email: address, code, newPassword: password });
  };

  const editCode = (next: string) => {
    if (reset.isError) reset.reset();
    setCode(next);
  };

  const backToEmail = () => {
    reset.reset();
    forgot.reset();
    setCode('');
    setPassword('');
    setStep('email');
  };

  const activeError = (
    step === 'email' ? forgot.error : (reset.error ?? forgot.error)
  ) as DomainError | null;
  const errorMessage = activeError
    ? t(ERROR_KEY[activeError.code] ?? 'auth.verify.errors.generic')
    : null;
  const time = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;

  return (
    <OnbFrame scroll>
      <OnbTopBar variant="circle" onBack={step === 'code' ? backToEmail : onBack} />
      {step === 'email' ? (
        <OnbHeadline i18nKey="auth.forgot.title" body={t('auth.forgot.subtitle')} />
      ) : (
        // The address goes in the small line: at headline size a long one breaks
        // mid-word across three lines.
        <OnbHeadline
          i18nKey="auth.forgot.codeTitle"
          body={t('auth.forgot.codeBody', { email: address })}
        />
      )}

      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 24, paddingTop: 26, gap: 12 }}>
          {step === 'email' ? (
            <OnbField
              icon="mail"
              placeholder={t('auth.login.emailPlaceholder')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              autoCorrect={false}
              spellCheck={false}
              returnKeyType="go"
              onSubmitEditing={requestCode}
              value={email}
              onChangeText={(text) => {
                if (forgot.isError) forgot.reset();
                setEmail(text);
              }}
            />
          ) : (
            <>
              <CodeInput
                value={code}
                onChange={editCode}
                length={CODE_LENGTH}
                error={reset.isError}
                autoFocus
                accessibilityLabel={t('auth.forgot.codeLabel')}
              />
              <OnbField
                icon="lock"
                placeholder={t('auth.forgot.passwordPlaceholder')}
                secureTextEntry={!visible}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="go"
                onSubmitEditing={changePassword}
                value={password}
                onChangeText={(text) => {
                  if (reset.isError) reset.reset();
                  setPassword(text);
                }}
                right={
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setVisible((v) => !v)}
                    hitSlop={10}
                  >
                    <Text
                      color={theme.palette.acc3}
                      style={{ fontSize: 12.5, fontWeight: '500' }}
                    >
                      {t(visible ? 'auth.register.hide' : 'auth.register.show')}
                    </Text>
                  </Pressable>
                }
              />
              <View style={{ paddingHorizontal: 2 }}>
                {remaining > 0 || forgot.isPending ? (
                  <Text
                    color={theme.palette.acc}
                    style={{ fontSize: 12.5, paddingVertical: 8 }}
                  >
                    {forgot.isPending
                      ? t('auth.verify.resending')
                      : t('auth.verify.resendIn', { time })}
                  </Text>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={resendCode}
                    hitSlop={8}
                    style={({ pressed }) => ({
                      paddingVertical: 8,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <Text
                      color={theme.palette.acc}
                      style={{ fontSize: 12.5, fontWeight: '500' }}
                    >
                      {t('auth.verify.resend')}
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={backToEmail}
                  hitSlop={8}
                  style={({ pressed }) => ({
                    paddingVertical: 8,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
                    {t('auth.forgot.changeEmail')}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>

        <View style={{ flex: 1, minHeight: 28 }} />

        <View style={{ paddingHorizontal: 22, paddingBottom: 12 }}>
          {errorMessage ? (
            <Text
              color={theme.colors.accentCoral}
              style={{ fontSize: 12.5, textAlign: 'center', marginBottom: 12 }}
            >
              {errorMessage}
            </Text>
          ) : null}
          {step === 'email' ? (
            <InkButton
              label={t('auth.forgot.send')}
              disabled={!emailReady}
              loading={forgot.isPending}
              onPress={requestCode}
              height={56}
            />
          ) : (
            <InkButton
              label={t('auth.forgot.submit')}
              disabled={!codeReady}
              loading={reset.isPending}
              onPress={changePassword}
              height={56}
            />
          )}
        </View>
      </View>
    </OnbFrame>
  );
}
