export type ArenaMode = 'battle' | 'side-by-side' | 'chat' | 'tools' | 'leaderboard';

export type ThinkingDepth = 'MINIMAL' | 'LOW' | 'MEDIUM' | 'HIGH';

export type LeaderboardCategory = 'overall' | 'coding' | 'packages' | 'spatial';

export interface ArenaModel {
  id: string;
  name: string;
  provider: string;
  backendModel: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  thinkingLevel: ThinkingDepth;
  specialty: string;
  systemPrompt: string;
  tier: 'Free';
  contextWindow: string;
  categories: LeaderboardCategory[];
}

export interface LeaderboardEntry {
  modelId: string;
  name: string;
  provider: string;
  tier: 'Free';
  overallElo: number;
  codingElo: number;
  packagesElo: number;
  spatialElo: number;
  wins: number;
  losses: number;
  ties: number;
  votes: number;
}

export type BattleWinner = 'A' | 'B' | 'tie' | 'both_bad';

export type FilePluginKind =
  | 'apk'
  | 'zip'
  | 'glb'
  | 'obj'
  | 'gltf'
  | 'image'
  | 'code'
  | 'document'
  | 'binary';

export interface ArchiveEntrySummary {
  path: string;
  size: number;
  compressedSize: number;
  isDir: boolean;
}

export interface ApkManifestSummary {
  hasManifest: boolean;
  dexCount: number;
  nativeAbis: string[];
  permissions: string[];
  packageHints: string[];
  resourceFiles: number;
  hasSignature: boolean;
}

export interface MeshPreviewPoint {
  x: number;
  y: number;
  z: number;
}

export interface MeshSummary {
  format: 'GLB' | 'OBJ' | 'GLTF';
  version?: string;
  generator?: string;
  vertices: number;
  faces: number;
  normals: number;
  uvs: number;
  meshNames: string[];
  materialNames: string[];
  nodeCount: number;
  animationCount: number;
  boundingBox?: {
    min: [number, number, number];
    max: [number, number, number];
  };
  previewVertices: MeshPreviewPoint[];
  previewEdges: [number, number][];
}

export interface ParsedFilePlugin {
  id: string;
  name: string;
  extension: string;
  sizeBytes: number;
  mimeType: string;
  kind: FilePluginKind;
  enabled: boolean;
  summary: string;
  parseError?: string;
  entries?: ArchiveEntrySummary[];
  totalEntries?: number;
  apkInfo?: ApkManifestSummary;
  meshInfo?: MeshSummary;
  textPreview?: string;
  hexPreview?: string;
  base64Data?: string;
  promptContext: string;
}

export interface ArenaTurn {
  id: string;
  prompt: string;
  pluginNames: string[];
  timestamp: number;
  responseA?: {
    modelId: string;
    text: string;
    latencyMs: number;
    error?: string;
  };
  responseB?: {
    modelId: string;
    text: string;
    latencyMs: number;
    error?: string;
  };
  vote?: BattleWinner;
  revealed?: boolean;
}

export interface DirectChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  modelId?: string;
  pluginNames?: string[];
  latencyMs?: number;
  error?: string;
  timestamp: number;
}

export interface FreeToolDefinition {
  id: string;
  title: string;
  subtitle: string;
  category: 'Packages & APK' | '3D & Spatial' | 'Code & Data' | 'Prompt Craft';
  supportedKinds: FilePluginKind[];
  defaultPrompt: string;
  systemInstruction: string;
  recommendedModelId: string;
}

export const ARENA_MODELS: ArenaModel[] = [
  {
    id: 'gemini-4-hydrogen-deep',
    name: 'Gemini 4 Hydrogen · Deep',
    provider: 'Google Gemini (Free)',
    backendModel: 'gemini-4-hydrogen',
    thinkingLevel: 'HIGH',
    specialty: 'Deep reasoning, multi-file analysis & architecture',
    systemPrompt:
      'You are Gemini 4 Hydrogen in high-reasoning mode inside OpenArena Studio. Analyze attached file plugins (APK, ZIP, GLB, OBJ, code, documents) rigorously, cite exact filenames, permissions, mesh metrics, or symbols observed, and deliver structured, actionable technical answers.',
    tier: 'Free',
    contextWindow: '1M',
    categories: ['overall', 'coding', 'packages', 'spatial'],
  },
  {
    id: 'gemini-4-hydrogen-balanced',
    name: 'Gemini 4 Hydrogen · Balanced',
    provider: 'Google Gemini (Free)',
    backendModel: 'gemini-4-hydrogen',
    thinkingLevel: 'MEDIUM',
    specialty: 'Balanced speed and structured clarity',
    systemPrompt:
      'You are Gemini 4 Hydrogen in balanced mode inside OpenArena Studio. Give clear, concise, well-organized answers grounded directly in any attached file plugin metadata or user prompt.',
    tier: 'Free',
    contextWindow: '1M',
    categories: ['overall', 'coding', 'packages', 'spatial'],
  },
  {
    id: 'gemini-4-hydrogen-flash',
    name: 'Gemini 4 Hydrogen · Fast',
    provider: 'Google Gemini (Free)',
    backendModel: 'gemini-4-hydrogen',
    thinkingLevel: 'LOW',
    specialty: 'Low-latency answers and quick code checks',
    systemPrompt:
      'You are Gemini 4 Hydrogen in low-latency mode. Be crisp, direct, and highlight the most important facts first without unnecessary filler.',
    tier: 'Free',
    contextWindow: '1M',
    categories: ['overall', 'coding'],
  },
  {
    id: 'gemini-3-1-flash-lite',
    name: 'Gemini 3.1 Flash Lite',
    provider: 'Google Gemini (Free)',
    backendModel: 'gemini-3.1-flash-lite',
    thinkingLevel: 'MINIMAL',
    specialty: 'Ultra-fast lightweight drafting & triage',
    systemPrompt:
      'You are Gemini 3.1 Flash Lite inside OpenArena Studio. Respond rapidly with clean bullet points and practical takeaways.',
    tier: 'Free',
    contextWindow: '1M',
    categories: ['overall', 'coding'],
  },
  {
    id: 'hydrogen-apk-auditor',
    name: 'Hydrogen · APK & Archive Auditor',
    provider: 'OpenArena Specialist',
    backendModel: 'gemini-4-hydrogen',
    thinkingLevel: 'HIGH',
    specialty: 'APK permissions, DEX layout, ZIP manifests & security',
    systemPrompt:
      'You are an Android & Package Security Specialist powered by Gemini 4 Hydrogen. When APK or ZIP plugins are attached, inspect permissions, native ABIs, DEX files, signatures, and directory structure. Flag potential security risks and optimization opportunities clearly.',
    tier: 'Free',
    contextWindow: '1M',
    categories: ['overall', 'packages', 'coding'],
  },
  {
    id: 'hydrogen-3d-spatial',
    name: 'Hydrogen · 3D & GLB/OBJ Analyst',
    provider: 'OpenArena Specialist',
    backendModel: 'gemini-4-hydrogen',
    thinkingLevel: 'MEDIUM',
    specialty: 'GLB/glTF & OBJ topology, materials & WebGL budgets',
    systemPrompt:
      'You are a 3D Graphics & Spatial Asset Engineer powered by Gemini 4 Hydrogen. When GLB, GLTF, or OBJ plugins are attached, analyze vertex/face budgets, bounding dimensions, UV/normal presence, material slots, and give concrete Three.js / mobile optimization advice.',
    tier: 'Free',
    contextWindow: '1M',
    categories: ['overall', 'spatial'],
  },
];

export const INITIAL_LEADERBOARD: LeaderboardEntry[] = [
  {
    modelId: 'gemini-4-hydrogen-deep',
    name: 'Gemini 4 Hydrogen · Deep',
    provider: 'Google Gemini (Free)',
    tier: 'Free',
    overallElo: 1348,
    codingElo: 1362,
    packagesElo: 1335,
    spatialElo: 1328,
    wins: 42,
    losses: 14,
    ties: 8,
    votes: 64,
  },
  {
    modelId: 'hydrogen-apk-auditor',
    name: 'Hydrogen · APK & Archive Auditor',
    provider: 'OpenArena Specialist',
    tier: 'Free',
    overallElo: 1326,
    codingElo: 1318,
    packagesElo: 1384,
    spatialElo: 1240,
    wins: 37,
    losses: 16,
    ties: 6,
    votes: 59,
  },
  {
    modelId: 'gemini-4-hydrogen-balanced',
    name: 'Gemini 4 Hydrogen · Balanced',
    provider: 'Google Gemini (Free)',
    tier: 'Free',
    overallElo: 1312,
    codingElo: 1315,
    packagesElo: 1304,
    spatialElo: 1308,
    wins: 34,
    losses: 19,
    ties: 9,
    votes: 62,
  },
  {
    modelId: 'hydrogen-3d-spatial',
    name: 'Hydrogen · 3D & GLB/OBJ Analyst',
    provider: 'OpenArena Specialist',
    tier: 'Free',
    overallElo: 1295,
    codingElo: 1270,
    packagesElo: 1245,
    spatialElo: 1378,
    wins: 29,
    losses: 18,
    ties: 5,
    votes: 52,
  },
  {
    modelId: 'gemini-4-hydrogen-flash',
    name: 'Gemini 4 Hydrogen · Fast',
    provider: 'Google Gemini (Free)',
    tier: 'Free',
    overallElo: 1264,
    codingElo: 1272,
    packagesElo: 1252,
    spatialElo: 1258,
    wins: 24,
    losses: 23,
    ties: 7,
    votes: 54,
  },
  {
    modelId: 'gemini-3-1-flash-lite',
    name: 'Gemini 3.1 Flash Lite',
    provider: 'Google Gemini (Free)',
    tier: 'Free',
    overallElo: 1228,
    codingElo: 1235,
    packagesElo: 1214,
    spatialElo: 1210,
    wins: 19,
    losses: 28,
    ties: 6,
    votes: 53,
  },
];

export const FREE_AI_TOOLS: FreeToolDefinition[] = [
  {
    id: 'apk-security-audit',
    title: 'APK Manifest & Permission Auditor',
    subtitle: 'Inspect Android APK permissions, native ABIs, DEX layout, and release readiness.',
    category: 'Packages & APK',
    supportedKinds: ['apk', 'zip'],
    defaultPrompt:
      'Audit this APK package plugin. List all detected permissions, native ABIs, DEX count, potential security concerns, and APK size optimization recommendations.',
    systemInstruction:
      'Perform a structured Android APK audit based strictly on the parsed APK plugin metadata and archive entries. Output sections: Package Overview, Permissions & Risk Surface, Binary & ABI Breakdown, and Optimization Checklist.',
    recommendedModelId: 'hydrogen-apk-auditor',
  },
  {
    id: 'mesh-3d-inspector',
    title: '3D GLB & OBJ Mesh Analyzer',
    subtitle: 'Evaluate vertex budgets, bounding boxes, PBR materials, and WebGL performance.',
    category: '3D & Spatial',
    supportedKinds: ['glb', 'obj', 'gltf'],
    defaultPrompt:
      'Analyze this 3D model plugin. Evaluate polygon density, bounding box proportions, normals/UV completeness, and recommend optimizations for real-time WebGL or mobile rendering.',
    systemInstruction:
      'Act as a senior 3D technical artist. Base your analysis on the parsed GLB/OBJ mesh summary. Provide: Geometry Budget, Coordinate & Scale Check, Shading/Material Readiness, and Target LOD Recommendations.',
    recommendedModelId: 'hydrogen-3d-spatial',
  },
  {
    id: 'zip-repo-brief',
    title: 'ZIP Bundle & Codebase Mapper',
    subtitle: 'Map archive trees, config manifests, dependencies, and entry points from any ZIP.',
    category: 'Packages & APK',
    supportedKinds: ['zip', 'code', 'document'],
    defaultPrompt:
      'Summarize the structure of this ZIP archive plugin. Identify entry points, configuration files, largest assets, and suggest cleanup or refactoring steps.',
    systemInstruction:
      'Summarize the archive layout clearly. Group files by role (source, config, assets, build artifacts) and highlight notable patterns or missing essentials.',
    recommendedModelId: 'gemini-4-hydrogen-deep',
  },
  {
    id: 'universal-format-decoder',
    title: 'Universal File & GKB/Binary Explainer',
    subtitle: 'Decode headers, schemas, and structures from GKB, JSON, XML, CSV, or raw binaries.',
    category: 'Code & Data',
    supportedKinds: ['binary', 'code', 'document', 'image'],
    defaultPrompt:
      'Examine the attached file plugin. Explain its format, structure, key fields or binary signature, and generate a clean parser snippet in TypeScript.',
    systemInstruction:
      'Inspect the attached file header, text preview, or hex dump. Explain what the format represents and provide clean, copy-ready TypeScript parsing code.',
    recommendedModelId: 'gemini-4-hydrogen-balanced',
  },
  {
    id: 'prompt-refiner',
    title: 'Arena Prompt Optimizer',
    subtitle: 'Rewrite rough instructions into crisp, high-signal prompts for model battles.',
    category: 'Prompt Craft',
    supportedKinds: ['code', 'document', 'apk', 'zip', 'glb', 'obj'],
    defaultPrompt:
      'Take my goal and craft 3 sharper prompt variants (Concise, Analytical, Adversarial Test) tailored for evaluating models in an AI Arena.',
    systemInstruction:
      'Produce 3 distinct, immediately usable prompt templates with clear evaluation criteria. Keep formatting clean and practical.',
    recommendedModelId: 'gemini-4-hydrogen-balanced',
  },
];
