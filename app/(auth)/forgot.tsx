import { router, useLocalSearchParams } from 'expo-router';

import { ForgotPasswordScreen } from '@/modules/auth/presentation';
import { useOnboardingStore } from '@/modules/onboarding/presentation/stores/useOnboardingStore';

export default function ForgotRoute() {
  const { email } = useLocalSearchParams<{ email?: string }>();

  return (
    <ForgotPasswordScreen
      email={email}
      onBack={() => router.back()}
      onReset={(session) => {
        // Someone who can recover a password has an account: complete onboarding
        // so the gate routes to tabs, as after a login.
        useOnboardingStore.getState().markCompleted({
          name: session.displayName,
          goal: null,
          bankId: null,
          sourceName: null,
          balance: 0,
        });
      }}
    />
  );
}
