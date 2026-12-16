import { useLocalSearchParams } from 'expo-router';

import { LoanScreen } from '@/modules/loans/presentation/screens/LoanScreen';

export default function LoanRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LoanScreen id={id} />;
}
