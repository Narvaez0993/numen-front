import { useLocalSearchParams } from 'expo-router';

import { AccountDetailScreen } from '@/modules/accounts/presentation/screens/AccountDetailScreen';

/** One account split into its pockets: a stack route, so back returns to the list. */
export default function AccountDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AccountDetailScreen accountId={id} />;
}
