/**
 * A realistic v2 weekly review — the week of 30 November to 6 December 2026 —
 * as the API sends it, plus the domain object the mapper makes of it. The JSON
 * is the backend's own example payload, so the tests read the server's words.
 */
import type { AgentOutput } from '../../domain/types/AgentFeed';
import {
  type AgentOutputResponse,
  toOutput,
} from '../repositories/HttpAssistantRepository';
import raw from './weekV2.json';
import { wireSlide } from './corteV2';

/** A fresh copy of the wire payload — mutate it freely. */
export function weekV2Response(): AgentOutputResponse {
  return JSON.parse(JSON.stringify(raw)) as AgentOutputResponse;
}

/** The week, mapped; `edit` reshapes the wire payload first. */
export function weekV2(edit?: (response: AgentOutputResponse) => void): AgentOutput {
  const response = weekV2Response();
  edit?.(response);
  return toOutput(response);
}

export { wireSlide };
