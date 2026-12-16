import { useLocalSearchParams } from 'expo-router';

import { LoanPlanScreen } from '@/modules/loans/presentation/screens/LoanPlanScreen';

export default function LoanPlanRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LoanPlanScreen id={id} />;
}
