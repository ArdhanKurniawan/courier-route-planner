import { buildBenchmarkInput } from "@/domain/benchmark-input";
import { buildDistanceMatrixSnapshot } from "@/domain/distance-matrix";
import type {
  StoredExperiment,
  StoredExperimentAttempt,
} from "@/lib/validation/optimization-result";

export const attemptUuid = "2df2b8b9-9783-4e4c-ae69-e2eede51c064";
const experimentUuid = "dcdfdb87-e66a-4a7b-9eeb-49eba5a61c00";
const matrixUuid = "841beba3-184f-4435-8c59-9b7372e691c4";
const timestamp = "2026-11-29T10:00:00.000Z";
export const benchmarkCaseId = "9007199254740993";
export const distanceMatrixId = "9007199254740994";
export const experimentId = "9007199254740995";
export const attemptId = "9007199254740996";
export const baseline = [0, 1, 2, 3, 0];
export const hybrid = [0, 3, 2, 1, 0];

export function frozenOptimizationFixture({
  legacy = false,
  coincident = false,
  shiftedSnap = false,
} = {}) {
  // All coordinates, directed costs and provider fields are synthetic offline fixtures.
  const archived = buildBenchmarkInput({
    scenario: {
      id: "1",
      depotId: "2",
      name: "QA",
      distributionPattern: "random",
      customerCount: 3,
      radiusMinM: null,
      radiusMaxM: null,
      generationSeed: null,
      status: "draft",
    },
    depot: {
      id: "2",
      name: "QA depot",
      address: null,
      latitude: -7,
      longitude: 110,
      isActive: true,
    },
    orders: ["9007199254741100", "9007199254741101", "9007199254741102"].map(
      (id, index) => ({
        id,
        scenarioId: "1",
        orderCode: "QA-" + index,
        customerName: "QA",
        address: null,
        source: "manual",
        latitude: coincident ? -7 : -7.01 - index / 100,
        longitude: coincident ? 110 : 110.01 + index / 100,
      }),
    ),
    provenance: { benchmarkCaseId, frozenAt: timestamp },
  });
  const nodes = archived.nodes.map(
    ({ index, kind, id, latitude, longitude }) => ({
      index,
      kind,
      id,
      latitude,
      longitude,
    }),
  );
  const matrix = {
    ...buildDistanceMatrixSnapshot({
      version: "distance-matrix/v1",
      provider: "osrm",
      endpoint: "https://api.justrouting.tech/",
      profile: "driving",
      options: {
        annotations: "distance",
        generateHints: false,
        snapRadiusM: 20,
      },
      unit: "meter",
      directed: true,
      inputHash: archived.inputHash,
      nodeOrder: nodes,
      matrix: [
        [0, 6, 6, 15],
        [1, 0, 4, 12],
        [11, 4, 0, 13],
        [4, 7, 4, 0],
      ],
      snapping: nodes.map(({ latitude, longitude }) => {
        const snap = {
          latitude: shiftedSnap ? latitude + 0.00005 : latitude,
          longitude,
          distanceM: shiftedSnap ? 6 : 0,
        };
        return { source: snap, destination: snap };
      }),
      provenance: {
        generatedAt: timestamp,
        apiVersion: "v1",
        ...(legacy
          ? {}
          : { actualProvider: "just-routing", generationMode: "research" }),
        dataVersion: null,
        softwareVersion: null,
        networkExtract: null,
        codeRevision: null,
      },
    }),
    id: distanceMatrixId,
    benchmarkCaseId,
    requestId: matrixUuid,
  };
  const experiment: StoredExperiment = {
    id: experimentId,
    requestId: experimentUuid,
    benchmarkCaseId,
    distanceMatrixId,
    inputHash: matrix.inputHash,
    matrixHash: matrix.matrixHash,
    algorithm: "NN_2OPT",
    algorithmVersion: "nn-two-opt/v1",
    createdAt: timestamp,
  };
  const routePoints = [
    ...baseline.map((nodeIndex, sequenceNumber) => ({
      routeKind: "baseline" as const,
      nodeIndex,
      sequenceNumber,
      distanceFromPreviousM: sequenceNumber
        ? matrix.matrix[baseline[sequenceNumber - 1]][nodeIndex]
        : null,
    })),
    ...hybrid.map((nodeIndex, sequenceNumber) => ({
      routeKind: "hybrid" as const,
      nodeIndex,
      sequenceNumber,
      distanceFromPreviousM: sequenceNumber
        ? matrix.matrix[hybrid[sequenceNumber - 1]][nodeIndex]
        : null,
    })),
  ];
  const attempt = {
    id: attemptId,
    experimentId,
    requestId: attemptUuid,
    benchmarkCaseId,
    runNumber: 1,
    attemptNumber: 1,
    timingKind: "operational-demo",
    startedAt: timestamp,
    completedAt: timestamp,
    status: "succeeded",
    metrics: {
      baselineDistanceM: 27,
      hybridDistanceM: 24,
      distanceSavedM: 3,
      improvementPercentage: (3 / 27) * 100,
      executionTimeMs: 1.2,
      customerCount: 3,
      visitedCustomerCount: 3,
      routeValid: true,
      twoOptPasses: 2,
      acceptedImprovements: 1,
    },
    routePoints,
    failureCode: null,
  } satisfies StoredExperimentAttempt;
  return { archived, matrix, experiment, attempt, nodes };
}
