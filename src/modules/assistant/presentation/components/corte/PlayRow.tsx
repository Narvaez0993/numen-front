import type { TFunction } from 'i18next';

import { categoryName } from '@/modules/categories/presentation/utils/categoryName';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { AgentPlay } from '../../../domain/types/AgentFeed';

/** A play's concrete numbers, once applied: «Subir el tope de Domicilios: $300.000 → $380.000». */
export function playAmountLine(play: AgentPlay, t: TFunction): string {
  switch (play.action) {
    case 'set_category_cap':
      return t('assistant.corte.play.setCap', {
        name: categoryName(play.categoryId, play.categoryName, t),
        amount: formatMoney(play.target),
      });
    case 'raise_category_cap':
      return t('assistant.corte.play.raiseCap', {
        name: categoryName(play.categoryId, play.categoryName, t),
        from: formatMoney(play.currentTarget),
        to: formatMoney(play.target),
      });
    case 'set_month_cap':
      return t('assistant.corte.play.monthCap', { amount: formatMoney(play.target) });
    case 'contribute_goal':
      return t('assistant.corte.play.contribute', {
        name: play.goalName,
        amount: formatMoney(play.amount),
      });
    case 'treat':
      return t('assistant.corte.play.treat', { amount: formatMoney(play.amount) });
  }
}
