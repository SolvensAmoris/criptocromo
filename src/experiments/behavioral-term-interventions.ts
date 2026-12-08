import type { NetworkState, SimulationConfig, Stimulus } from '../core/types';

export type TermInterventionKind = 'ACT_RAW_SCALE' | 'NEIGHBOR_TERM_SCALE';
export type EnginePolicy = 'O' | 'D';
export type ApplicationStatus = 'APPLIED' | 'PENDING' | 'EXPIRED';

export interface TermIntervention {
  kind: TermInterventionKind;
  /** Dimensionless relative perturbation. Valid range: 0 <= delta < 1. */
  delta: number;
}

export interface InterventionPolicy extends TermIntervention {
  /** One-based transition tick on which the intervention may be applied. */
  activeTick: number;
}

export interface TermComponents {
  readonly retained: number;
  readonly resonant: number;
  readonly neighbor: number;
  readonly memory: number;
}

export interface GuardDResult {
  readonly nodeIndex: number;
  readonly success: boolean;
  readonly valueBefore: number;
  /** Null when the D guard aborts before producing an accepted value. */
  readonly valueAfter: number | null;
}

export interface InterventionTrace {
  /** One-based transition tick evaluated by this call. */
  readonly tick: number;
  readonly status: ApplicationStatus;
  readonly factorsByNode: readonly number[];
  /** Per-node components, before and after the intervention. */
  readonly termsBefore: readonly TermComponents[];
  readonly termsAfter: readonly TermComponents[];
  /** Per-node raw sums, before and after the intervention. */
  readonly rawBefore: readonly number[];
  readonly rawAfter: readonly number[];
  /** Null for O; per-node guard outcomes for D. */
  readonly guardDResult: readonly GuardDResult[] | null;
  readonly inputStateUnchanged: boolean;
}

export interface DetailedStepResult {
  readonly state: NetworkState;
  readonly trace: InterventionTrace | null;
}

export class TermInterventionExecutionError extends Error {
  readonly trace: InterventionTrace;

  constructor(message: string, trace: InterventionTrace) {
    super(message);
    this.name = 'TermInterventionExecutionError';
    this.trace = trace;
  }
}

export const TERM_INTERVENTION_TICK = 2;
export const DIAGNOSTIC_OVERFLOW_GUARD_ABS = 1_000_000;

const clamp = (value: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, value));

function snapshotState(state: NetworkState): string {
  return JSON.stringify({
    tick: state.tick,
    nodes: state.nodes.map(node => ({
      id: node.id,
      preferredFrequency: node.preferredFrequency,
      activation: node.activation,
      memory: node.memory
    })),
    weights: state.weights.map(row => [...row])
  });
}

/**
 * Detailed diagnostic transition. A policy is one-shot: it applies only when
 * activeTick equals state.tick + 1. Future policies are PENDING; past policies
 * are EXPIRED. With diagnosticMode=false no trace or state snapshot is built.
 *
 * Historical O/D engines are not imported or modified here. The equations and
 * left-to-right raw addition order remain aligned with their implementations.
 */
export function stepWithTermInterventionDetailed(
  state: NetworkState,
  stimulus: Stimulus,
  config: SimulationConfig,
  enginePolicy: EnginePolicy,
  intervention?: InterventionPolicy,
  diagnosticMode = false
): DetailedStepResult {
  if (!Number.isFinite(stimulus.frequency) || !Number.isFinite(stimulus.intensity)) {
    throw new Error('Stimulus values must be finite numbers');
  }
  if (enginePolicy !== 'O' && enginePolicy !== 'D') {
    throw new Error('Engine policy must be O or D');
  }
  if (intervention && (
    !Number.isInteger(intervention.activeTick) ||
    intervention.activeTick < 1
  )) {
    throw new Error('Intervention activeTick must be a positive integer');
  }
  if (intervention && (
    !Number.isFinite(intervention.delta) ||
    intervention.delta < 0 ||
    intervention.delta >= 1
  )) {
    throw new Error('Intervention delta must be finite and satisfy 0 <= delta < 1');
  }

  const currentTick = state.tick + 1;
  const status: ApplicationStatus | null = intervention
    ? intervention.activeTick === currentTick
      ? 'APPLIED'
      : intervention.activeTick > currentTick
        ? 'PENDING'
        : 'EXPIRED'
    : null;
  const applied = status === 'APPLIED';
  const inputSnapshot = diagnosticMode ? snapshotState(state) : null;
  const input = clamp(stimulus.intensity);

  const termsBefore: TermComponents[] = [];
  const termsAfter: TermComponents[] = [];
  const rawBefore: number[] = [];
  const rawAfter: number[] = [];
  const factorsByNode: number[] = [];
  const guardResults: GuardDResult[] = [];

  const nextNodes = state.nodes.map((node, i) => {
    const distance = stimulus.frequency - node.preferredFrequency;
    const resonance = config.switches.resonance
      ? Math.exp(-config.resonanceWidth * distance * distance)
      : 1;
    const neighborSignal = state.nodes.reduce(
      (sum, neighbor, j) => sum + state.weights[i][j] * neighbor.activation,
      0
    );
    const retainedTerm = config.alpha * node.activation;
    const resonantTerm = config.beta * resonance * input;
    const neighborContribution = config.gamma * neighborSignal;
    const retainedMemory = config.switches.memory ? node.memory : 0;
    const memoryTerm = config.eta * retainedMemory;

    const before: TermComponents = {
      retained: retainedTerm,
      resonant: resonantTerm,
      neighbor: neighborContribution,
      memory: memoryTerm
    };
    // Preserve historical left-to-right floating-point addition order.
    const raw = retainedTerm + resonantTerm + neighborContribution + memoryTerm;
    const factor = applied && intervention
      ? (i % 2 === 0 ? 1 + intervention.delta : 1 - intervention.delta)
      : 1;
    let after: TermComponents = before;
    let adjustedRaw = raw;

    if (applied && intervention) {
      if (intervention.kind === 'ACT_RAW_SCALE') {
        adjustedRaw = raw * factor;
        after = {
          retained: retainedTerm * factor,
          resonant: resonantTerm * factor,
          neighbor: neighborContribution * factor,
          memory: memoryTerm * factor
        };
      } else {
        const adjustedNeighbor = neighborContribution * factor;
        after = {
          retained: retainedTerm,
          resonant: resonantTerm,
          neighbor: adjustedNeighbor,
          memory: memoryTerm
        };
        adjustedRaw = retainedTerm + resonantTerm + adjustedNeighbor + memoryTerm;
      }
    }

    termsBefore.push(before);
    termsAfter.push(after);
    rawBefore.push(raw);
    rawAfter.push(adjustedRaw);
    factorsByNode.push(factor);
    return { node, adjustedRaw };
  });

  const unchanged = (): boolean =>
    inputSnapshot === null || snapshotState(state) === inputSnapshot;

  const nextActivations = nextNodes.map(({ node, adjustedRaw }, i) => {
    if (!Number.isFinite(adjustedRaw)) {
      if (enginePolicy === 'D') {
        guardResults.push({
          nodeIndex: i,
          success: false,
          valueBefore: adjustedRaw,
          valueAfter: null
        });
        const trace = diagnosticMode && status
          ? {
              tick: currentTick,
              status,
              factorsByNode,
              termsBefore,
              termsAfter,
              rawBefore,
              rawAfter,
              guardDResult: guardResults,
              inputStateUnchanged: unchanged()
            } satisfies InterventionTrace
          : null;
        if (trace) throw new TermInterventionExecutionError('D rejected non-finite raw activation', trace);
      }
      throw new Error('Non-finite activation');
    }

    if (enginePolicy === 'D') {
      if (Math.abs(adjustedRaw) > DIAGNOSTIC_OVERFLOW_GUARD_ABS) {
        guardResults.push({
          nodeIndex: i,
          success: false,
          valueBefore: adjustedRaw,
          valueAfter: null
        });
        const trace = diagnosticMode && status
          ? {
              tick: currentTick,
              status,
              factorsByNode,
              termsBefore,
              termsAfter,
              rawBefore,
              rawAfter,
              guardDResult: guardResults,
              inputStateUnchanged: unchanged()
            } satisfies InterventionTrace
          : null;
        if (trace) {
          throw new TermInterventionExecutionError(
            `D overflow guard triggered: ${adjustedRaw}`,
            trace
          );
        }
        throw new Error(`D overflow guard triggered: ${adjustedRaw}`);
      }
      guardResults.push({
        nodeIndex: i,
        success: true,
        valueBefore: adjustedRaw,
        valueAfter: adjustedRaw
      });
      return adjustedRaw;
    }
    return clamp(adjustedRaw);
  });

  const nextNodesWithMemory = state.nodes.map((node, i) => ({
    ...node,
    activation: nextActivations[i],
    memory: config.switches.memory
      ? clamp(config.lambda * node.memory + (1 - config.lambda) * node.activation)
      : 0
  }));

  const nextWeights = state.weights.map((row, i) =>
    row.map((weight, j) => {
      if (i === j || !config.switches.plasticity) return weight;
      const hebbian = config.plasticityRate *
        nextNodesWithMemory[i].activation * nextNodesWithMemory[j].activation;
      return clamp(weight + hebbian - config.decayRate * weight, 0, 1);
    })
  );

  const nextState: NetworkState = {
    nodes: nextNodesWithMemory,
    weights: nextWeights,
    tick: currentTick
  };

  const trace: InterventionTrace | null = diagnosticMode && status
    ? {
        tick: currentTick,
        status,
        factorsByNode,
        termsBefore,
        termsAfter,
        rawBefore,
        rawAfter,
        guardDResult: enginePolicy === 'D' ? guardResults : null,
        inputStateUnchanged: unchanged()
      }
    : null;

  return { state: nextState, trace };
}

/**
 * Backward-compatible state-only wrapper. Without an explicit activeTick,
 * the intervention retains the original behavior and targets tick 2.
 */
export function stepWithTermIntervention(
  state: NetworkState,
  stimulus: Stimulus,
  config: SimulationConfig,
  policy: EnginePolicy,
  intervention?: TermIntervention
): NetworkState {
  const scheduled: InterventionPolicy | undefined = intervention
    ? { ...intervention, activeTick: TERM_INTERVENTION_TICK }
    : undefined;
  return stepWithTermInterventionDetailed(
    state, stimulus, config, policy, scheduled, false
  ).state;
}
