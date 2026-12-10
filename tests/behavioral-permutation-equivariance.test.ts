import { describe, expect, it } from 'vitest';
import type { NetworkState, SimulationConfig } from '../src/core/types';
import { defaultConfig } from '../src/experiments/at001/config';
import * as O from '../src/experiments/at002-calibration/engines/engine-v0.1.0-O';
import * as D from '../src/experiments/at002-calibration/engines/engine-v0.2.0-D';
import {
  stepWithTermInterventionDetailed,
  type EnginePolicy,
  type TermInterventionKind
} from '../src/experiments/behavioral-term-interventions';

const stimulus = { frequency: 0.5, intensity: 0.3 };
const delta = 0.2;
const tolerance = 1e-12;

type Engine = {
  createNetwork(config: SimulationConfig): NetworkState;
  stepNetwork(state: NetworkState, stimulus: typeof stimulus, config: SimulationConfig): NetworkState;
};

const engines: Record<EnginePolicy, Engine> = { O, D };
const config = (seed = 303): SimulationConfig => ({
  ...defaultConfig,
  seed,
  switches: { memory: true, resonance: true, plasticity: true }
});

function permuteStateById(state: NetworkState, orderedIds: number[]): NetworkState {
  const indexById = new Map(state.nodes.map((node, index) => [node.id, index]));
  if (orderedIds.length !== state.nodes.length ||
      new Set(orderedIds).size !== state.nodes.length ||
      orderedIds.some(id => !indexById.has(id))) {
    throw new Error('Permutation must contain every persistent node ID exactly once');
  }

  const indices = orderedIds.map(id => indexById.get(id)!);
  return {
    tick: state.tick,
    nodes: indices.map(index => ({ ...state.nodes[index] })),
    // Repository convention: weights[i][j] is j's contribution to i.
    // Permute target rows and source columns together.
    weights: indices.map(i => indices.map(j => state.weights[i][j]))
  };
}

function byNodeId(ids: number[], values: number[]): Map<number, number> {
  if (ids.length !== values.length) throw new Error('Node/value length mismatch');
  return new Map(ids.map((id, index) => [id, values[index]]));
}

function maxMappedDifference(
  leftIds: number[],
  left: number[],
  rightIds: number[],
  right: number[]
): number {
  const leftMap = byNodeId(leftIds, left);
  const rightMap = byNodeId(rightIds, right);
  if (leftMap.size !== rightMap.size) throw new Error('Node identity set mismatch');
  return Math.max(...leftIds.map(id => {
    const a = leftMap.get(id);
    const b = rightMap.get(id);
    if (a === undefined || b === undefined) throw new Error('Missing node identity');
    return Math.abs(a - b);
  }));
}

function maxStateDifferenceById(left: NetworkState, right: NetworkState): number {
  const leftIds = left.nodes.map(node => node.id);
  const rightIds = right.nodes.map(node => node.id);
  const rightIndex = new Map(right.nodes.map((node, index) => [node.id, index]));
  if (left.nodes.length !== right.nodes.length || rightIndex.size !== right.nodes.length) {
    throw new Error('State node identity mismatch');
  }

  let maximum = 0;
  for (let i = 0; i < left.nodes.length; i += 1) {
    const node = left.nodes[i];
    const j = rightIndex.get(node.id);
    if (j === undefined) throw new Error('Missing node ID ' + node.id);
    const other = right.nodes[j];
    maximum = Math.max(
      maximum,
      Math.abs(node.preferredFrequency - other.preferredFrequency),
      Math.abs(node.activation - other.activation),
      Math.abs(node.memory - other.memory)
    );

    for (let k = 0; k < left.nodes.length; k += 1) {
      const sourceId = left.nodes[k].id;
      const rightSourceIndex = rightIndex.get(sourceId);
      if (rightSourceIndex === undefined) throw new Error('Missing source node ID ' + sourceId);
      maximum = Math.max(
        maximum,
        Math.abs(left.weights[i][k] - right.weights[j][rightSourceIndex])
      );
    }
  }
  return maximum;
}

function prepare(variant: EnginePolicy) {
  const cfg = config();
  const engine = engines[variant];
  const initial = engine.createNetwork(cfg);
  const afterTick1 = engine.stepNetwork(initial, stimulus, cfg);
  return { cfg, afterTick1 };
}

function runIntervention(
  variant: EnginePolicy,
  state: NetworkState,
  kind: TermInterventionKind
) {
  const cfg = config();
  return stepWithTermInterventionDetailed(
    state,
    stimulus,
    cfg,
    variant,
    { kind, delta, activeTick: 2 },
    true
  );
}

const ids = Array.from({ length: defaultConfig.nodeCount }, (_, id) => id);

// New positions preserve the original even/odd class while changing order.
const evenIds = ids.filter(id => id % 2 === 0).reverse();
const oddIds = ids.filter(id => id % 2 === 1).reverse();
const parityPreservingOrder = ids.map((_, position) =>
  position % 2 === 0
    ? evenIds[position / 2]
    : oddIds[Math.floor(position / 2)]
);

// Every node moves to the opposite index parity (24-node cyclic shift).
const paritySwappingOrder = [...ids.slice(1), ids[0]];

describe('behavioral permutation equivariance by persistent node identity', () => {
  it.each(['O', 'D'] as const)(
    'baseline trajectory is equivariant under arbitrary representation permutation (%s)',
    variant => {
      const { cfg, afterTick1 } = prepare(variant);
      const permutedTick1 = permuteStateById(afterTick1, paritySwappingOrder);
      const base = engines[variant].stepNetwork(afterTick1, stimulus, cfg);
      const permuted = engines[variant].stepNetwork(permutedTick1, stimulus, cfg);

      expect(maxStateDifferenceById(base, permuted)).toBeLessThanOrEqual(tolerance);
    }
  );

  it.each(['O', 'D'] as const)(
    'I-RAW and I-NEIGHBOR preserve identity-aligned results when index parity is preserved (%s)',
    variant => {
      const { afterTick1 } = prepare(variant);
      const permutedTick1 = permuteStateById(afterTick1, parityPreservingOrder);

      for (const kind of ['ACT_RAW_SCALE', 'NEIGHBOR_TERM_SCALE'] as const) {
        const base = runIntervention(variant, afterTick1, kind);
        const permuted = runIntervention(
          variant,
          permutedTick1,
          kind
        );
        const permutedIds = permuted.state.nodes.map(node => node.id);

        expect(base.trace?.status).toBe('APPLIED');
        expect(permuted.trace?.status).toBe('APPLIED');
        expect(maxStateDifferenceById(base.state, permuted.state)).toBeLessThanOrEqual(tolerance);
        expect(maxMappedDifference(
          base.state.nodes.map(node => node.id),
          base.trace!.rawAfter,
          permutedIds,
          permuted.trace!.rawAfter
        )).toBeLessThanOrEqual(tolerance);
      }
    }
  );

  it.each(['O', 'D'] as const)(
    'I-RAW and I-NEIGHBOR change assignment under parity-swapping permutation (%s)',
    variant => {
      const { afterTick1 } = prepare(variant);
      const permutedTick1 = permuteStateById(afterTick1, paritySwappingOrder);
      const permutedIds = permutedTick1.nodes.map(node => node.id);

      for (const kind of ['ACT_RAW_SCALE', 'NEIGHBOR_TERM_SCALE'] as const) {
        const base = runIntervention(variant, afterTick1, kind);
        const permuted = runIntervention(variant, permutedTick1, kind);
        const originalFactorsById = byNodeId(
          afterTick1.nodes.map(node => node.id),
          base.trace!.factorsByNode
        );
        const permutedFactorsById = byNodeId(
          permutedIds,
          permuted.trace!.factorsByNode
        );

        // The treatment factor follows array position, not persistent node ID.
        for (const id of ids) {
          expect(permutedFactorsById.get(id)).toBe(2 - originalFactorsById.get(id)!);
        }

        expect(maxMappedDifference(
          base.state.nodes.map(node => node.id),
          base.trace!.rawAfter,
          permuted.state.nodes.map(node => node.id),
          permuted.trace!.rawAfter
        )).toBeGreaterThan(1e-8);
      }
    }
  );
});
