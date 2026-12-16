import { useLocalSearchParams } from 'expo-router';

import {
  LoanSimulateScreen,
  type SimulateMode,
} from '@/modules/loans/presentation/screens/LoanSimulateScreen';

export default function LoanSimulateRoute() {
  const { id, mode, amount } = useLocalSearchParams<{
    id: string;
    mode?: SimulateMode;
    amount?: string;
  }>();
  return (
    <LoanSimulateScreen
      id={id}
      initial={mode}
      amount={amount ? Number(amount) : undefined}
    />
  );
}
