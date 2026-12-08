import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NetworkState, SimulationConfig, Stimulus } from '../core/types';
import { defaultConfig } from './at001/config';
import * as O from './at002-calibration/engines/engine-v0.1.0-O';
import * as D from './at002-calibration/engines/engine-v0.2.0-D';
import { calculateRawActivations } from './at002-calibration/diagnostics';
import {
  TermInterventionExecutionError,
  stepWithTermInterventionDetailed,
  type TermInterventionKind
} from './behavioral-term-interventions';
import configJson from '../../experiments/AT-002-CALIBRATION/configuration.json';

type Variant = 'O' | 'D';
type Engine = {
  createNetwork(config: SimulationConfig): NetworkState;
  stepNetwork(state: NetworkState, stimulus: Stimulus, config: SimulationConfig): NetworkState;
};
type TickObservation = {
  tick: number;
  status: 'completed' | 'guard_aborted';
  rawActivation: number[];
  neighborContribution: number[];
  activation: number[] | null;
  memory: number[] | null;
  weights: number[] | null;
  meanActivation: number | null;
  meanMemory: number | null;
  totalAbsoluteWeightDelta: number | null;
  clippedNodes: number[];
  rawOutOfRangeNodes: number[];
  interventionTrace?: unknown;
};
type RunResult = {
  seed: number;
  variant: Variant;
  condition: string;
  kind: TermInterventionKind | null;
  delta: number;
  status: 'COMPLETE' | 'ABORTED_GUARD';
  abortTick: number | null;
  abortReason: string | null;
  y16: number | null;
  lastCompletedTick: number;
  firstClippingTick: number | null;
  firstClippingNodes: number[];
  totalRawOutOfRange: number;
  observations: TickObservation[];
};

const engines: Record<Variant, Engine> = { O, D };
const config = configJson as {
  engineVariants: Record<Variant, { module: string; sourceBlobSha1: string; dependencyBlobSha1: Record<string, string> }>;
  seeds: number[];
  protocol: { targetFrequency: number; pulseSteps: number; recoverySteps: number };
  cal01: { intensity: number; switches: { memory: boolean; resonance: boolean; plasticity: boolean } };
};
const LEVELS = [1e-6, 1e-8, 1e-10] as const;
const ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const OUT = path.join(ROOT, 'artifacts/BEHAVIORAL-SENSITIVITY-002');
const RUN_ID = process.env.SENSITIVITY_002_RUN_ID ?? '';
const sha256 = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');
const gitBlobSha1 = (bytes: Buffer): string =>
  createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');

function verifyPinnedEngines(): void {
  for (const variant of ['O', 'D'] as const) {
    const identity = config.engineVariants[variant];
    if (gitBlobSha1(readFileSync(path.join(ROOT, identity.module))) !== identity.sourceBlobSha1) {
      throw new Error('Pinned source mismatch: ' + variant);
    }
    for (const [file, expected] of Object.entries(identity.dependencyBlobSha1)) {
      if (gitBlobSha1(readFileSync(path.join(ROOT, file))) !== expected) {
        throw new Error('Pinned dependency mismatch: ' + variant + ': ' + file);
      }
    }
  }
}

function stimuli(): Stimulus[] {
  return Array.from(
    { length: config.protocol.pulseSteps + config.protocol.recoverySteps },
    (_, index) => ({
      frequency: config.protocol.targetFrequency,
      intensity: index < config.protocol.pulseSteps ? config.cal01.intensity : 0
    })
  );
}

function neighborTerms(state: NetworkState, simConfig: SimulationConfig): number[] {
  return state.nodes.map((_, i) => {
    const signal = state.nodes.reduce(
      (sum, neighbor, j) => sum + state.weights[i][j] * neighbor.activation,
      0
    );
    return simConfig.gamma * signal;
  });
}

function observe(
  previous: NetworkState,
  next: NetworkState,
  raw: number[],
  neighbor: number[],
  variant: Variant,
  trace?: unknown
): TickObservation {
  const rawOutOfRangeNodes = raw.map((value, i) => value < 0 || value > 1 ? i : -1).filter(i => i >= 0);
  const weightDelta = next.weights.flatMap((row, i) =>
    row.map((value, j) => Math.abs(value - previous.weights[i][j]))
  );
  return {
    tick: next.tick,
    status: 'completed',
    rawActivation: raw,
    neighborContribution: neighbor,
    activation: next.nodes.map(node => node.activation),
    memory: next.nodes.map(node => node.memory),
    weights: next.weights.flat(),
    meanActivation: next.nodes.reduce((sum, node) => sum + node.activation, 0) / next.nodes.length,
    meanMemory: next.nodes.reduce((sum, node) => sum + node.memory, 0) / next.nodes.length,
    totalAbsoluteWeightDelta: weightDelta.reduce((sum, value) => sum + value, 0),
    clippedNodes: variant === 'O' ? rawOutOfRangeNodes : [],
    rawOutOfRangeNodes,
    ...(trace === undefined ? {} : { interventionTrace: trace })
  };
}

function simulate(
  seed: number,
  variant: Variant,
  condition: 'BASELINE' | 'I_RAW' | 'I_NEIGHBOR',
  delta: number
): RunResult {
  const simConfig: SimulationConfig = {
    ...defaultConfig,
    seed,
    switches: { ...config.cal01.switches }
  };
  let state = engines[variant].createNetwork(simConfig);
  const observations: TickObservation[] = [];
  let abortTick: number | null = null;
  let abortReason: string | null = null;
  const kind: TermInterventionKind | null =
    condition === 'I_RAW' ? 'ACT_RAW_SCALE' :
    condition === 'I_NEIGHBOR' ? 'NEIGHBOR_TERM_SCALE' : null;

  for (const stimulus of stimuli()) {
    const tick = state.tick + 1;
    const raw = calculateRawActivations(state, stimulus, simConfig);
    const neighbor = neighborTerms(state, simConfig);
    try {
      let next: NetworkState;
      let trace: unknown;
      let observedRaw = raw;
      let observedNeighbor = neighbor;
      if (tick === 2 && kind) {
        const detailed = stepWithTermInterventionDetailed(
          state,
          stimulus,
          simConfig,
          variant,
          { kind, delta, activeTick: 2 },
          true
        );
        next = detailed.state;
        trace = detailed.trace;
        if (!detailed.trace || detailed.trace.status !== 'APPLIED') {
          throw new Error('Expected an APPLIED intervention trace at tick 2');
        }
        observedRaw = [...detailed.trace.rawAfter];
        observedNeighbor = detailed.trace.termsAfter.map(terms => terms.neighbor);
      } else {
        next = engines[variant].stepNetwork(state, stimulus, simConfig);
      }
      observations.push(observe(state, next, observedRaw, observedNeighbor, variant, trace));
      state = next;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (variant !== 'D' || !message.includes('overflow guard')) throw error;
      abortTick = tick;
      abortReason = message;
      const failedTrace = error instanceof TermInterventionExecutionError ? error.trace : null;
      const failedRaw = failedTrace ? [...failedTrace.rawAfter] : raw;
      const failedNeighbor = failedTrace
        ? failedTrace.termsAfter.map(terms => terms.neighbor)
        : neighbor;
      const rawOutOfRangeNodes = failedRaw.map((value, i) => value < 0 || value > 1 ? i : -1).filter(i => i >= 0);
      observations.push({
        tick,
        status: 'guard_aborted',
        rawActivation: failedRaw,
        neighborContribution: failedNeighbor,
        activation: null,
        memory: null,
        weights: null,
        meanActivation: null,
        meanMemory: null,
        totalAbsoluteWeightDelta: null,
        clippedNodes: [],
        rawOutOfRangeNodes,
        ...(failedTrace ? { interventionTrace: failedTrace } : {})
      });
      break;
    }
  }

  const completed = observations.filter(item => item.status === 'completed');
  const y16 = completed.length >= 16
    ? completed.slice(0, 16).reduce((sum, item) => sum + item.meanActivation!, 0) / 16
    : null;
  return {
    seed, variant, condition, kind, delta,
    status: abortTick === null && completed.length === 42 ? 'COMPLETE' : 'ABORTED_GUARD',
    abortTick, abortReason, y16,
    lastCompletedTick: completed.at(-1)?.tick ?? 0,
    firstClippingTick: observations.find(item => item.clippedNodes.length > 0)?.tick ?? null,
    firstClippingNodes: observations.find(item => item.clippedNodes.length > 0)?.clippedNodes ?? [],
    totalRawOutOfRange: observations.reduce((sum, item) => sum + item.rawOutOfRangeNodes.length, 0),
    observations
  };
}

function maxDifference(a: number[] | null, b: number[] | null): number | null {
  if (!a || !b) return null;
  if (a.length !== b.length) throw new Error('Observation vector length mismatch');
  return a.length ? Math.max(...a.map((value, index) => Math.abs(value - b[index]))) : 0;
}

function compareToBaseline(base: RunResult, result: RunResult) {
  const common = Math.min(base.observations.filter(x => x.status === 'completed').length,
    result.observations.filter(x => x.status === 'completed').length);
  let firstExactStateDifference: number | null = null;
  const comparisons = [];
  for (let i = 0; i < common; i += 1) {
    const a = base.observations[i];
    const b = result.observations[i];
    const activation = maxDifference(a.activation, b.activation)!;
    const memory = maxDifference(a.memory, b.memory)!;
    const weights = maxDifference(a.weights, b.weights)!;
    const raw = maxDifference(a.rawActivation, b.rawActivation)!;
    const neighbor = maxDifference(a.neighborContribution, b.neighborContribution)!;
    if (firstExactStateDifference === null &&
      (activation !== 0 || memory !== 0 || weights !== 0)) firstExactStateDifference = i + 1;
    comparisons.push({
      tick: i + 1,
      maxRawActivationDifference: raw,
      maxNeighborContributionDifference: neighbor,
      maxActivationDifference: activation,
      maxMemoryDifference: memory,
      maxWeightDifference: weights
    });
  }
  return {
    commonCompletedTicks: common,
    firstExactStateDifference,
    comparisons,
    structuralChanged: base.status !== result.status || base.abortTick !== result.abortTick ||
      base.firstClippingTick !== result.firstClippingTick ||
      JSON.stringify(base.firstClippingNodes) !== JSON.stringify(result.firstClippingNodes),
    y16AbsoluteDifference: base.y16 !== null && result.y16 !== null
      ? Math.abs(base.y16 - result.y16) : null
  };
}

function run(): void {
  const protocolPath = path.join(ROOT, 'docs/BEHAVIORAL-SENSITIVITY-002-PROTOCOL-v0.1.md');
  const protocol = readFileSync(protocolPath, 'utf8');

  if (process.argv.includes('--preflight')) {
    verifyPinnedEngines();
    const trajectoryCount = config.seeds.length * 2 * 7;
    process.stdout.write(JSON.stringify({
      status: 'PREFLIGHT_ONLY_NO_CAMPAIGN',
      protocolFrozen: protocol.includes('BEHAVIORAL-SENSITIVITY-002 | v1.0 FROZEN'),
      seedCount: config.seeds.length,
      variants: ['O', 'D'],
      conditions: ['BASELINE', 'I_RAW x 3 levels', 'I_NEIGHBOR x 3 levels'],
      expectedTrajectoryCount: trajectoryCount,
      levels: LEVELS,
      pinnedEngineSources: 'VERIFIED',
      campaignStarted: false
    }, null, 2) + '\\n');
    return;
  }

  if (process.env.SENSITIVITY_002_AUTHORIZED !== 'YES') {
    throw new Error('Explicit SENSITIVITY_002_AUTHORIZED=YES required');
  }
  if (!/^[A-Za-z0-9._-]{8,80}$/.test(RUN_ID)) {
    throw new Error('Set a unique SENSITIVITY_002_RUN_ID');
  }
  if (!protocol.includes('BEHAVIORAL-SENSITIVITY-002 | v1.0 FROZEN')) {
    throw new Error('Protocol is not frozen as v1.0; campaign execution blocked');
  }
  if (existsSync(path.join(OUT, RUN_ID))) throw new Error('Run directory exists; overwrite forbidden');
  verifyPinnedEngines();

  const configRaw = readFileSync(path.join(ROOT, 'experiments/AT-002-CALIBRATION/configuration.json'));
  const baseline = new Map<string, RunResult>();
  const results: RunResult[] = [];
  const comparisons: Record<string, unknown>[] = [];
  const specs: Array<{ condition: 'BASELINE' | 'I_RAW' | 'I_NEIGHBOR'; delta: number }> = [
    { condition: 'BASELINE', delta: 0 },
    ...(['I_RAW', 'I_NEIGHBOR'] as const).flatMap(condition =>
      LEVELS.map(delta => ({ condition, delta }))
    )
  ];

  for (const variant of ['O', 'D'] as const) {
    for (const seed of config.seeds) {
      const base = simulate(seed, variant, 'BASELINE', 0);
      baseline.set(variant + ':' + seed, base);
      results.push(base);
      for (const spec of specs.slice(1)) {
        const result = simulate(seed, variant, spec.condition, spec.delta);
        results.push(result);
        const comparison = compareToBaseline(base, result);
        for (const tick of comparison.comparisons) {
          comparisons.push({
            seed, variant, condition: spec.condition, delta: spec.delta, ...tick
          });
        }
      }
    }
  }

  const expected = config.seeds.length * 2 * specs.length;
  if (results.length !== expected) {
    throw new Error('Trajectory count mismatch: ' + results.length + '/' + expected);
  }

  const sourceCommit = process.env.GITHUB_SHA ??
    execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const primitiveBytes = readFileSync(path.join(ROOT, 'src/experiments/behavioral-term-interventions.ts'));
  const manifest = {
    experimentId: 'BEHAVIORAL-SENSITIVITY-002',
    protocolVersion: '1.0.0',
    runId: RUN_ID,
    status: 'EXECUTED',
    sourceCommit,
    configSha256: sha256(configRaw),
    protocolSha256: sha256(protocol),
    interventionPrimitiveSha256: sha256(primitiveBytes),
    seedSet: config.seeds,
    variants: ['O', 'D'],
    interventions: ['I_RAW', 'I_NEIGHBOR'],
    levels: LEVELS,
    trajectoryCount: results.length,
    expectedTrajectoryCount: expected,
    pulseTicks: config.protocol.pulseSteps,
    recoveryTicks: config.protocol.recoverySteps,
    yWindowTicks: [1, 16],
    runtime: { node: process.version, platform: process.platform, arch: process.arch },
    createdAt: new Date().toISOString()
  };
  const directory = path.join(OUT, RUN_ID);
  mkdirSync(directory, { recursive: true });
  const files: Record<string, string> = {
    'manifest.json': JSON.stringify(manifest, null, 2) + '\n',
    'summaries.json': JSON.stringify(results.map(({ observations, ...summary }) => ({
      ...summary,
      observationsCount: observations.length
    })), null, 2) + '\n',
    'tick-observations.jsonl': results.flatMap(result =>
      result.observations.map(observation => JSON.stringify({
        seed: result.seed,
        variant: result.variant,
        condition: result.condition,
        delta: result.delta,
        ...observation
      }))
    ).join('\n') + '\n',
    'tick-comparisons.jsonl': comparisons.map(row => JSON.stringify(row)).join('\n') + '\n'
  };
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(directory, name), content, { flag: 'wx' });
  }
  writeFileSync(
    path.join(directory, 'checksums.sha256'),
    Object.entries(files).map(([name, content]) => sha256(content) + '  ' + name).join('\n') + '\n',
    { flag: 'wx' }
  );
  process.stdout.write(JSON.stringify({
    manifest,
    completedTrajectories: results.filter(item => item.status === 'COMPLETE').length,
    abortedTrajectories: results.filter(item => item.status === 'ABORTED_GUARD').length,
    artifactDirectory: 'artifacts/BEHAVIORAL-SENSITIVITY-002/' + RUN_ID
  }, null, 2) + '\n');
}

run();
