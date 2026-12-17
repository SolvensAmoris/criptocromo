import { describe, expect, it } from 'vitest';
import { defaultConfig } from '../src/experiments/at001/config';
import * as O from '../src/experiments/at002-calibration/engines/engine-v0.1.0-O';
import * as D from '../src/experiments/at002-calibration/engines/engine-v0.2.0-D';
import { stepWithTermInterventionDetailed } from '../src/experiments/behavioral-term-interventions';
import type {
  InterventionPolicy,
  EnginePolicy
} from '../src/experiments/behavioral-term-interventions';
import type { NetworkState } from '../src/core/types';

/**
 * Diagnostic permutation-equivariance test (issue #38).
 *
 * Documents, WITHOUT modifying the intervention primitive, the protocol,
 * or any frozen AT-004/S002 artifact, that:
 *
 * - The historical O/D engines are equivariant (up to floating-point
 *   summation order) under arbitrary node/matrix permutations aligned by
 *   persistent node ID.
 * - I-RAW and I-NEIGHBOR remain invariant under a permutation that
 *   preserves the parity of each node's array position.
 * - I-RAW and I-NEIGHBOR are NOT equivariant under a permutation that swaps
 *   the parity of array positions: the alternating factor in
 *   `behavioral-term-interventions.ts` is defined by array index
 *   (`i % 2`), not by persistent node identity.
 *
 * This test documents a limitation of the current semantics. It does not
 * decide whether the alternating factor should be defined by position or by
 * persistent identity; that decision belongs to a separate protocol update.
 */

const config = (seed = 101) => ({
  ...defaultConfig,
  seed,
  switches: { memory: true, resonance: true, plasticity: true }
});
const stimulus = { frequency: 0.5, intensity: 1 };

/** Floating-point tolerance for permutation-induced reordering of
 *  left-to-right summation in the historical engines. */
const FP_EPS = 1e-12;

function permute(state: NetworkState, order: readonly number[]): NetworkState {
  return {
    nodes: order.map(position => state.nodes[position]),
    weights: order.map(i => order.map(j => state.weights[i][j])),
    tick: state.tick
  };
}

/** Parity-preserving permutation: newPos % 2 === oldPos % 2 for every node. */
function parityPreservingOrder(nodeCount: number): number[] {
  const order: number[] = [];
  const half = nodeCount / 2;
  for (let slot = 0; slot < half; slot += 1) {
    order[2 * slot] = 2 * (half - 1 - slot);
    order[2 * slot + 1] = 2 * (half - 1 - slot) + 1;
  }
  return order;
}

/** Parity-swapping permutation: adjacent node pairs exchange parity. */
function paritySwappingOrder(nodeCount: number): number[] {
  const order: number[] = [];
  for (let slot = 0; slot < nodeCount / 2; slot += 1) {
    order[2 * slot] = 2 * slot + 1;
    order[2 * slot + 1] = 2 * slot;
  }
  return order;
}

function alignedActivations(state: NetworkState): Map<number, number> {
  return new Map(state.nodes.map(node => [node.id, node.activation]));
}

function expectAlignedEqual(base: NetworkState, other: NetworkState): void {
  expect(other.nodes.length).toBe(base.nodes.length);
  const baseline = alignedActivations(base);
  for (const node of other.nodes) {
    const expected = baseline.get(node.id);
    expect(expected).toBeDefined();
    const delta = Math.abs(node.activation - (expected as number));
    expect(delta).toBeLessThanOrEqual(FP_EPS);
  }
}

function maxAlignedDiff(base: NetworkState, other: NetworkState): number {
  const baseline = alignedActivations(base);
  let max = 0;
  for (const node of other.nodes) {
    max = Math.max(max, Math.abs(node.activation - (baseline.get(node.id) as number)));
  }
  return max;
}

function intervene(
  state: NetworkState,
  policy: EnginePolicy,
  intervention: InterventionPolicy
): NetworkState {
  return stepWithTermInterventionDetailed(
    state, stimulus, config(), policy, intervention, false
  ).state;
}

function seedStates(policy: EnginePolicy): { base: NetworkState; permuted: (order: number[]) => NetworkState } {
  const cfg = config();
  const initial = policy === 'O' ? O.createNetwork(cfg) : D.createNetwork(cfg);
  const first = policy === 'O' ? O.stepNetwork(initial, stimulus, cfg) : D.stepNetwork(initial, stimulus, cfg);
  return {
    base: first,
    permuted: order => permute(first, order)
  };
}

const DELTA = 0.2;
const rawIntervention: InterventionPolicy = { kind: 'ACT_RAW_SCALE', delta: DELTA, activeTick: 2 };
const neighborIntervention: InterventionPolicy = { kind: 'NEIGHBOR_TERM_SCALE', delta: DELTA, activeTick: 2 };

describe('diagnostic: permutation equivariance by persistent node identity (issue #38)', () => {
  it('historical O and D engines are equivariant under parity-preserving permutation', () => {
    for (const policy of ['O', 'D'] as const) {
      const { base, permuted } = seedStates(policy);
      const order = parityPreservingOrder(base.nodes.length);
      const nextBase = policy === 'O'
        ? O.stepNetwork(base, stimulus, config())
        : D.stepNetwork(base, stimulus, config());
      const nextPermuted = policy === 'O'
        ? O.stepNetwork(permuted(order), stimulus, config())
        : D.stepNetwork(permuted(order), stimulus, config());
      expectAlignedEqual(nextBase, nextPermuted);
    }
  });

  it('historical O and D engines are equivariant under parity-swapping permutation', () => {
    for (const policy of ['O', 'D'] as const) {
      const { base, permuted } = seedStates(policy);
      const order = paritySwappingOrder(base.nodes.length);
      const nextBase = policy === 'O'
        ? O.stepNetwork(base, stimulus, config())
        : D.stepNetwork(base, stimulus, config());
      const nextPermuted = policy === 'O'
        ? O.stepNetwork(permuted(order), stimulus, config())
        : D.stepNetwork(permuted(order), stimulus, config());
      expectAlignedEqual(nextBase, nextPermuted);
    }
  });

  it('I-RAW is invariant under a parity-preserving permutation', () => {
    for (const policy of ['O', 'D'] as const) {
      const { base, permuted } = seedStates(policy);
      const order = parityPreservingOrder(base.nodes.length);
      expectAlignedEqual(
        intervene(base, policy, rawIntervention),
        intervene(permuted(order), policy, rawIntervention)
      );
    }
  });

  it('I-NEIGHBOR is invariant under a parity-preserving permutation', () => {
    for (const policy of ['O', 'D'] as const) {
      const { base, permuted } = seedStates(policy);
      const order = parityPreservingOrder(base.nodes.length);
      expectAlignedEqual(
        intervene(base, policy, neighborIntervention),
        intervene(permuted(order), policy, neighborIntervention)
      );
    }
  });

  it('I-RAW is NOT equivariant under a parity-swapping permutation (documented limitation)', () => {
    for (const policy of ['O', 'D'] as const) {
      const { base, permuted } = seedStates(policy);
      const order = paritySwappingOrder(base.nodes.length);
      const baseOut = intervene(base, policy, rawIntervention);
      const permutedOut = intervene(permuted(order), policy, rawIntervention);
      const maxDiff = maxAlignedDiff(baseOut, permutedOut);
      // The alternating factor follows array position (i % 2), so a node whose
      // position parity changes receives the opposite factor (1+delta vs 1-delta).
      expect(maxDiff).toBeGreaterThan(DELTA);
      // Every node that changed parity diverges; the dependency is positional,
      // not an artifact of a single node.
      expect(maxDiff).toBeGreaterThan(0.3);
    }
  });

  it('I-NEIGHBOR is NOT equivariant under a parity-swapping permutation (documented limitation)', () => {
    for (const policy of ['O', 'D'] as const) {
      const { base, permuted } = seedStates(policy);
      const order = paritySwappingOrder(base.nodes.length);
      const baseOut = intervene(base, policy, neighborIntervention);
      const permutedOut = intervene(permuted(order), policy, neighborIntervention);
      const maxDiff = maxAlignedDiff(baseOut, permutedOut);
      // I-NEIGHBOR scales only the neighbor term (weight gamma), so the
      // positional divergence is smaller than I-RAW's but still far above
      // floating-point reordering noise.
      expect(maxDiff).toBeGreaterThan(1e-3);
    }
  });

  it('the alternating factor is a function of array position, not persistent node identity', () => {
    const cfg = config();
    const initial = D.createNetwork(cfg);
    const state = D.stepNetwork(initial, stimulus, cfg);
    const { trace } = stepWithTermInterventionDetailed(
      state, stimulus, cfg, 'D', rawIntervention, true
    );
    // Document the current semantics: factor alternates by index i.
    state.nodes.forEach((node, i) => {
      expect(trace?.factorsByNode[i]).toBe(i % 2 === 0 ? 1 + DELTA : 1 - DELTA);
      expect(node.id).toBeDefined();
    });
    // Permutation changes the factor assigned to a given persistent id.
    const order = paritySwappingOrder(state.nodes.length);
    const permutedTrace = stepWithTermInterventionDetailed(
      permute(state, order), stimulus, cfg, 'D', rawIntervention, true
    ).trace;
    const baseFactors = new Map(state.nodes.map((node, i) => [node.id, trace?.factorsByNode[i] as number]));
    let changed = 0;
    permute(state, order).nodes.forEach((node, newPos) => {
      if (baseFactors.get(node.id) !== permutedTrace?.factorsByNode[newPos]) changed += 1;
    });
    expect(changed).toBe(state.nodes.length);
  });
});