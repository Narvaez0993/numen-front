import { useTranslation } from 'react-i18next';

import { REMINDER_HOURS } from '../../domain';
import { hourLabel } from '../utils/labels';

import { RadioSheet } from './RadioSheet';

type Props = {
  visible: boolean;
  value: number;
  onChange: (hour: number) => void;
  onClose: () => void;
};

/** The hour every reminder goes out at: whole hours, morning to night. */
export function HourPickerSheet({ visible, value, onChange, onClose }: Props) {
  const { t, i18n } = useTranslation();
  // An hour saved outside the offered range still shows as the current answer.
  const hours = REMINDER_HOURS.includes(value)
    ? REMINDER_HOURS
    : [...REMINDER_HOURS, value].sort((a, b) => a - b);

  return (
    <RadioSheet
      visible={visible}
      title={t('reminders.hour.pickerTitle')}
      options={hours.map((hour) => ({
        value: String(hour),
        label: hourLabel(hour, i18n.language),
      }))}
      value={String(value)}
      onChange={(next) => onChange(Number(next))}
      onClose={onClose}
    />
  );
}
