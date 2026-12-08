import { useLocalSearchParams } from 'expo-router';

import { CapDetailScreen } from '@/modules/budgets/presentation/screens/CapDetailScreen';

/** One cap, from the list or from a result card: a stack route, so back always has somewhere to go. */
export default function CapDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CapDetailScreen capId={id} />;
}
