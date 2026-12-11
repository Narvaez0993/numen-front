/**
 * A realistic v2 Corte — November 2026, three months of history — as the API
 * sends it, plus the domain object the mapper makes of it. The JSON is the same
 * one the simulator is seeded with, so the tests and the screen read one month.
 */
import type { AgentOutput } from '../../domain/types/AgentFeed';
import {
  type AgentOutputResponse,
  toOutput,
} from '../repositories/HttpAssistantRepository';
import raw from './corteV2.json';

type SlideJson = { type: string; [key: string]: unknown };

/** A fresh copy of the wire payload — mutate it freely. */
export function corteV2Response(): AgentOutputResponse {
  return JSON.parse(JSON.stringify(raw)) as AgentOutputResponse;
}

/** The slide of `type` inside a wire payload, to edit a variant in place. */
export function wireSlide(response: AgentOutputResponse, type: string): SlideJson {
  const slide = (response.payload.slides as SlideJson[] | undefined)?.find(
    (s) => s.type === type,
  );
  if (!slide) throw new Error(`fixture has no ${type} slide`);
  return slide;
}

/** The November Corte, mapped; `edit` reshapes the wire payload first. */
export function corteV2(edit?: (response: AgentOutputResponse) => void): AgentOutput {
  const response = corteV2Response();
  edit?.(response);
  return toOutput(response);
}

/** The same month as somebody's first: one month on the line, nothing to compare. */
export function firstMonthCorte(): AgentOutput {
  return corteV2((response) => {
    const line = wireSlide(response, 'month_line');
    const months = line.months as unknown[];
    line.months = months.slice(-1);
    line.deltas = [];
    line.text =
      'Es tu primer mes. Desde diciembre, esta línea sigue con el mes nuevo y se compara.';
    const share = wireSlide(response, 'share');
    share.headline_pct = null;
  });
}
