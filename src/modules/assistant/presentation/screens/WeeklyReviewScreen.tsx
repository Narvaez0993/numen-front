import { OutputStoriesScreen } from './CorteScreen';

/**
 * «Tu semana»: the weekly review, as six stories on the Corte's own player —
 * with its list view, its swipe down to close, and its play. It opens as a fade
 * modal (declared in app/_layout.tsx), from Home's notice or from «Resúmenes».
 */
export function WeeklyReviewScreen() {
  return (
    <OutputStoriesScreen
      titleKey="assistant.weekly.title"
      loadFailedKey="assistant.weekly.loadFailed"
    />
  );
}
