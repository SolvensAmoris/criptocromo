import { describe, expect, it } from 'vitest';
import { defaultConfig } from '../src/experiments/at001/config';
import * as O from '../src/experiments/at002-calibration/engines/engine-v0.1.0-O';
import * as D from '../src/experiments/at002-calibration/engines/engine-v0.2.0-D';
import {
  DIAGNOSTIC_OVERFLOW_GUARD_ABS,
  TermInterventionExecutionError,
  stepWithTermIntervention,
  stepWithTermInterventionDetailed,
  TERM_INTERVENTION_TICK
} from '../src/experiments/behavioral-term-interventions';
import type { NetworkState } from '../src/core/types';

const config = (seed = 101) => ({
  ...defaultConfig,
  seed,
  switches: { memory: true, resonance: true, plasticity: true }
});
const stimulus = { frequency: 0.5, intensity: 1 };
const clone = (state: NetworkState): NetworkState => JSON.parse(JSON.stringify(state)) as NetworkState;

function tickOne(policy: 'O' | 'D' = 'D', cfg = config()): NetworkState {
  const initial = policy === 'O' ? O.createNetwork(cfg) : D.createNetwork(cfg);
  return stepWithTermIntervention(initial, stimulus, cfg, policy);
}

describe('term-level sensitivity intervention primitive', () => {
  it('matches historical O and D transitions bit-for-bit when no intervention is supplied', () => {
    for (const seed of [101, 303, 606]) {
      const cfg = config(seed);
      let actualO = O.createNetwork(cfg);
      let expectedO = O.createNetwork(cfg);
      let actualD = D.createNetwork(cfg);
      let expectedD = D.createNetwork(cfg);
      for (let tick = 0; tick < 5; tick += 1) {
        actualO = stepWithTermIntervention(actualO, stimulus, cfg, 'O');
        expectedO = O.stepNetwork(expectedO, stimulus, cfg);
        actualD = stepWithTermIntervention(actualD, stimulus, cfg, 'D');
        expectedD = D.stepNetwork(expectedD, stimulus, cfg);
        expect(actualO).toEqual(expectedO);
        expect(actualD).toEqual(expectedD);
      }
    }
  });

  it('keeps the original tick-2 behavior through the state-only compatibility wrapper', () => {
    const cfg = config();
    const tick1 = tickOne('D', cfg);
    const baseline = stepWithTermIntervention(tick1, stimulus, cfg, 'D');
    const changed = stepWithTermIntervention(tick1, stimulus, cfg, 'D', {
      kind: 'ACT_RAW_SCALE', delta: 1e-6
    });
    expect(changed).not.toEqual(baseline);
    expect(changed.tick).toBe(2);
    expect(TERM_INTERVENTION_TICK).toBe(2);
  });

  it('reports APPLIED and the exact alternating factor on tick 2', () => {
    const cfg = config();
    const state = tickOne('D', cfg);
    const before = clone(state);
    const { trace } = stepWithTermInterventionDetailed(
      state, stimulus, cfg, 'D',
      { kind: 'ACT_RAW_SCALE', delta: 0.2, activeTick: 2 }, true
    );

    expect(trace?.status).toBe('APPLIED');
    expect(trace?.tick).toBe(2);
    expect(trace?.factorsByNode).toEqual(state.nodes.map((_, i) => i % 2 === 0 ? 1.2 : 0.8));
    trace?.rawBefore.forEach((raw, i) => {
      expect(trace.rawAfter[i]).toBe(raw * trace.factorsByNode[i]);
    });
    expect(trace?.inputStateUnchanged).toBe(true);
    expect(state).toEqual(before);
  });

  it('scales only neighborContribution for NEIGHBOR_TERM_SCALE', () => {
    const cfg = config();
    const state = tickOne('D', cfg);
    const { trace } = stepWithTermInterventionDetailed(
      state, stimulus, cfg, 'D',
      { kind: 'NEIGHBOR_TERM_SCALE', delta: 0.2, activeTick: 2 }, true
    );

    expect(trace?.status).toBe('APPLIED');
    trace?.termsBefore.forEach((before, i) => {
      const after = trace.termsAfter[i];
      const factor = trace.factorsByNode[i];
      expect(after.retained).toBe(before.retained);
      expect(after.resonant).toBe(before.resonant);
      expect(after.memory).toBe(before.memory);
      expect(after.neighbor).toBe(before.neighbor * factor);
      expect(trace.rawAfter[i]).toBe(
        before.retained + before.resonant + before.neighbor * factor + before.memory
      );
    });
  });

  it('treats delta zero as an applied identity intervention', () => {
    const cfg = config();
    const state = tickOne('O', cfg);
    const { trace, state: output } = stepWithTermInterventionDetailed(
      state, stimulus, cfg, 'O',
      { kind: 'ACT_RAW_SCALE', delta: 0, activeTick: 2 }, true
    );
    const baseline = O.stepNetwork(state, stimulus, cfg);

    expect(trace?.status).toBe('APPLIED');
    expect(trace?.factorsByNode.every(factor => factor === 1)).toBe(true);
    expect(trace?.rawAfter).toEqual(trace?.rawBefore);
    expect(trace?.termsAfter).toEqual(trace?.termsBefore);
    expect(output).toEqual(baseline);
  });

  it('reports PENDING without changing the transition and preserves input immutability', () => {
    const cfg = config();
    const state = tickOne('O', cfg);
    const before = clone(state);
    const diagnostic = stepWithTermInterventionDetailed(
      state, stimulus, cfg, 'O',
      { kind: 'NEIGHBOR_TERM_SCALE', delta: 0.2, activeTick: 5 }, true
    );
    const ordinary = stepWithTermInterventionDetailed(
      clone(state), stimulus, cfg, 'O',
      { kind: 'NEIGHBOR_TERM_SCALE', delta: 0.2, activeTick: 5 }, false
    );

    expect(diagnostic.trace?.status).toBe('PENDING');
    expect(diagnostic.trace?.inputStateUnchanged).toBe(true);
    expect(diagnostic.trace?.factorsByNode.every(factor => factor === 1)).toBe(true);
    expect(diagnostic.trace?.rawAfter).toEqual(diagnostic.trace?.rawBefore);
    expect(diagnostic.state).toEqual(ordinary.state);
    expect(ordinary.trace).toBeNull();
    expect(state).toEqual(before);
  });

  it('reports EXPIRED on tick 3 and executes the ordinary O transition on the altered state', () => {
    const cfg = config();
    const tick2 = stepWithTermIntervention(
      tickOne('O', cfg), stimulus, cfg, 'O',
      { kind: 'ACT_RAW_SCALE', delta: 0.2 }
    );
    const { state: tick3, trace } = stepWithTermInterventionDetailed(
      tick2, stimulus, cfg, 'O',
      { kind: 'ACT_RAW_SCALE', delta: 0.2, activeTick: 2 }, true
    );

    expect(trace?.status).toBe('EXPIRED');
    expect(trace?.tick).toBe(3);
    expect(trace?.factorsByNode.every(factor => factor === 1)).toBe(true);
    expect(trace?.rawAfter).toEqual(trace?.rawBefore);
    expect(tick3).toEqual(O.stepNetwork(tick2, stimulus, cfg));
  });

  it('records the D guard abort without inventing a post-guard value', () => {
    const cfg = {
      ...config(),
      alpha: 0,
      beta: DIAGNOSTIC_OVERFLOW_GUARD_ABS * 2,
      gamma: 0,
      eta: 0,
      switches: { memory: false, resonance: false, plasticity: false }
    };
    const state: NetworkState = {
      nodes: [
        { id: 0, preferredFrequency: 0.5, activation: 0, memory: 0 },
        { id: 1, preferredFrequency: 0.5, activation: 0, memory: 0 }
      ],
      weights: [[0, 0], [0, 0]],
      tick: 1
    };
    const before = clone(state);

    let caught: unknown;
    try {
      stepWithTermInterventionDetailed(
        state, stimulus, cfg, 'D',
        { kind: 'ACT_RAW_SCALE', delta: 0.1, activeTick: 2 }, true
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(TermInterventionExecutionError);
    const trace = (caught as TermInterventionExecutionError).trace;
    expect(trace.status).toBe('APPLIED');
    expect(trace.rawBefore[0]).toBeGreaterThan(DIAGNOSTIC_OVERFLOW_GUARD_ABS);
    const guardResults = trace.guardDResult;
    expect(guardResults).not.toBeNull();
    if (!guardResults) throw new Error('Expected D guard trace');
    expect(guardResults[0]).toEqual({
      nodeIndex: 0,
      success: false,
      valueBefore: trace.rawAfter[0],
      valueAfter: null
    });
    expect(trace.inputStateUnchanged).toBe(true);
    expect(state).toEqual(before);
  });

  it('rejects invalid delta and invalid activeTick values', () => {
    const cfg = config();
    const state = tickOne('O', cfg);
    for (const delta of [-0.1, 1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => stepWithTermInterventionDetailed(
        state, stimulus, cfg, 'O',
        { kind: 'ACT_RAW_SCALE', delta, activeTick: 2 }, true
      )).toThrow(/delta/);
    }
    for (const activeTick of [0, -1, 1.5, Number.NaN]) {
      expect(() => stepWithTermInterventionDetailed(
        state, stimulus, cfg, 'O',
        { kind: 'ACT_RAW_SCALE', delta: 0.1, activeTick }, true
      )).toThrow(/activeTick/);
    }
  });

  it('does not attach trace overhead to diagnosticMode=false', () => {
    const cfg = config();
    const state = tickOne('D', cfg);
    const result = stepWithTermInterventionDetailed(
      state, stimulus, cfg, 'D',
      { kind: 'ACT_RAW_SCALE', delta: 0.1, activeTick: 5 }, false
    );
    expect(result.trace).toBeNull();
    expect(result.state).toEqual(D.stepNetwork(state, stimulus, cfg));
  });
});
