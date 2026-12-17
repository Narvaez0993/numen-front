import { useTranslation } from 'react-i18next';

import { REMIND_OPTIONS, type RemindWhen } from '../../domain';

import { RadioSheet } from './RadioSheet';

type Props = {
  visible: boolean;
  value: RemindWhen | null;
  onChange: (next: RemindWhen) => void;
  onClose: () => void;
  /** Offers «No avisarme de este». Off where an answer is required. */
  allowNone?: boolean;
  /** Says the day-of question still comes. Only true of subscriptions. */
  footnote?: boolean;
};

/** «¿Cuándo te aviso?» — the same five answers wherever a payment asks it. */
export function RemindPickerSheet({
  visible,
  value,
  onChange,
  onClose,
  allowNone = true,
  footnote = true,
}: Props) {
  const { t } = useTranslation();
  const options = REMIND_OPTIONS.filter((option) => allowNone || option !== 'none').map(
    (option) => ({ value: option, label: t(`reminders.picker.options.${option}`) }),
  );

  return (
    <RadioSheet
      visible={visible}
      title={t('reminders.picker.title')}
      options={options}
      value={value}
      onChange={onChange}
      onClose={onClose}
      footnote={footnote ? t('reminders.picker.footnote') : undefined}
    />
  );
}
