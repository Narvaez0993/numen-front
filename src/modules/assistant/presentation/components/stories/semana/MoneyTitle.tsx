import { Text } from '@/shared/presentation/components';

import { highlightRuns } from '../../../utils/storyFormat';
import { Title, TITLE_STYLE } from '../corte/parts';
import type { WordSegment } from '../motion';

/**
 * A headline that carries an amount («Esta semana se cobran $239.900.»): told
 * word by word like any title, with the amount as its own `tabular` word, so
 * privacy mode masks it as it masks every amount in the app.
 */
export function MoneyTitle({
  text,
  at,
  size = 34,
}: {
  text: string;
  at?: number;
  size?: number;
}) {
  const style = { ...TITLE_STYLE, fontSize: size, letterSpacing: -size * 0.035 };
  const segments: WordSegment[] = highlightRuns(text).map((run, k) =>
    run.kind === 'money' ? (
      <Text key={k} tabular style={style}>
        {run.text}
      </Text>
    ) : (
      run.text
    ),
  );
  return <Title segments={segments} at={at} size={size} label={text} />;
}
