import {HttpClient} from '@angular/common/http';
import {Injectable, PLATFORM_ID, computed, inject, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {firstValueFrom} from 'rxjs';
import {
  ARENA_MODELS,
  ArenaMode,
  ArenaModel,
  ArenaTurn,
  BattleWinner,
  DirectChatMessage,
  FREE_AI_TOOLS,
  FreeToolDefinition,
  INITIAL_LEADERBOARD,
  LeaderboardCategory,
  LeaderboardEntry,
  ParsedFilePlugin,
} from '../core/models';
import {applyBattleVote, pickBlindPair, sortLeaderboard} from '../core/elo';
import {buildPluginPromptContext, parseFilePlugin} from '../core/file-plugin-parser';
import {SAMPLE_PLUGINS, SamplePluginAsset} from '../core/sample-plugins';

interface GenerateApiResponse {
  modelId: string;
  backendModel: string;
  text: string;
  latencyMs: number;
  error?: string;
}

const LEADERBOARD_STORAGE_KEY = 'openarena_leaderboard_v1';
const THEME_STORAGE_KEY = 'openarena_theme_v1';

@Injectable({providedIn: 'root'})
export class ArenaStore {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly models = ARENA_MODELS;
  readonly tools = FREE_AI_TOOLS;
  readonly samplePlugins = SAMPLE_PLUGINS;

  readonly mode = signal<ArenaMode>('battle');
  readonly darkMode = signal<boolean>(false);
  readonly sidebarOpen = signal<boolean>(false);

  // Active Direct File Plugins
  readonly plugins = signal<ParsedFilePlugin[]>([]);
  readonly inspectedPluginId = signal<string | null>(null);
  readonly pluginBusy = signal<boolean>(false);

  readonly activePlugins = computed(() =>
    this.plugins().filter((p) => p.enabled),
  );

  readonly inspectedPlugin = computed(() => {
    const id = this.inspectedPluginId();
    return id ? this.plugins().find((p) => p.id === id) ?? null : null;
  });

  // Battle mode state
  readonly blindPair = signal<[ArenaModel, ArenaModel]>(pickBlindPair(ARENA_MODELS));
  readonly battleTurns = signal<ArenaTurn[]>([]);
  readonly battleLoadingA = signal<boolean>(false);
  readonly battleLoadingB = signal<boolean>(false);
  readonly battleCategory = signal<LeaderboardCategory>('overall');

  // Side-by-Side mode state
  readonly sideModelAId = signal<string>(ARENA_MODELS[0].id);
  readonly sideModelBId = signal<string>(ARENA_MODELS[4].id);
  readonly sideTurns = signal<ArenaTurn[]>([]);
  readonly sideLoadingA = signal<boolean>(false);
  readonly sideLoadingB = signal<boolean>(false);

  // Direct Chat mode state
  readonly chatModelId = signal<string>(ARENA_MODELS[0].id);
  readonly chatMessages = signal<DirectChatMessage[]>([]);
  readonly chatLoading = signal<boolean>(false);

  // Free Tools mode state
  readonly selectedToolId = signal<string>(FREE_AI_TOOLS[0].id);
  readonly toolModelId = signal<string>(FREE_AI_TOOLS[0].recommendedModelId);
  readonly toolLoading = signal<boolean>(false);
  readonly toolOutput = signal<{
    toolTitle: string;
    modelName: string;
    text: string;
    latencyMs: number;
    error?: string;
  } | null>(null);

  // Leaderboard state
  readonly leaderboard = signal<LeaderboardEntry[]>(INITIAL_LEADERBOARD);
  readonly leaderboardCategory = signal<LeaderboardCategory>('overall');
  readonly leaderboardSearch = signal<string>('');

  readonly sortedLeaderboard = computed(() =>
    sortLeaderboard(
      this.leaderboard(),
      this.leaderboardCategory(),
      this.leaderboardSearch(),
    ),
  );

  readonly selectedTool = computed<FreeToolDefinition>(
    () =>
      this.tools.find((t) => t.id === this.selectedToolId()) ?? this.tools[0],
  );

  readonly isGenerating = computed(
    () =>
      this.battleLoadingA() ||
      this.battleLoadingB() ||
      this.sideLoadingA() ||
      this.sideLoadingB() ||
      this.chatLoading() ||
      this.toolLoading(),
  );

  constructor() {
    if (this.isBrowser) {
      this.hydrateFromStorage();
    }
  }

  private hydrateFromStorage(): void {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'dark') {
        this.darkMode.set(true);
        document.documentElement.classList.add('dark');
      }
      const savedBoard = localStorage.getItem(LEADERBOARD_STORAGE_KEY);
      if (savedBoard) {
        const parsed = JSON.parse(savedBoard) as LeaderboardEntry[];
        if (Array.isArray(parsed) && parsed.length === INITIAL_LEADERBOARD.length) {
          this.leaderboard.set(parsed);
        }
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  toggleTheme(): void {
    const next = !this.darkMode();
    this.darkMode.set(next);
    if (this.isBrowser) {
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors
      }
    }
  }

  setMode(nextMode: ArenaMode): void {
    this.mode.set(nextMode);
    this.sidebarOpen.set(false);
  }

  toggleSidebar(open?: boolean): void {
    this.sidebarOpen.set(open ?? !this.sidebarOpen());
  }

  selectTool(toolId: string): void {
    this.selectedToolId.set(toolId);
    const tool = this.tools.find((t) => t.id === toolId);
    if (tool) {
      this.toolModelId.set(tool.recommendedModelId);
    }
    this.toolOutput.set(null);
  }

  async attachFiles(files: FileList | File[]): Promise<void> {
    const list = Array.from(files);
    if (list.length === 0) return;
    this.pluginBusy.set(true);
    try {
      const parsedList: ParsedFilePlugin[] = [];
      for (const file of list) {
        const buf = await file.arrayBuffer();
        const parsed = await parseFilePlugin(buf, file.name, file.type);
        parsedList.push(parsed);
      }
      this.plugins.update((curr) => [...curr, ...parsedList]);
    } finally {
      this.pluginBusy.set(false);
    }
  }

  async attachSamplePlugin(sample: SamplePluginAsset): Promise<ParsedFilePlugin | null> {
    const existing = this.plugins().find((p) => p.name === sample.filename);
    if (existing) {
      if (!existing.enabled) {
        this.togglePlugin(existing.id);
      }
      return existing;
    }
    this.pluginBusy.set(true);
    try {
      const buf = await sample.createBuffer();
      const parsed = await parseFilePlugin(buf, sample.filename, sample.mimeType);
      this.plugins.update((curr) => [...curr, parsed]);
      return parsed;
    } finally {
      this.pluginBusy.set(false);
    }
  }

  togglePlugin(id: string): void {
    this.plugins.update((curr) =>
      curr.map((p) => (p.id === id ? {...p, enabled: !p.enabled} : p)),
    );
  }

  removePlugin(id: string): void {
    if (this.inspectedPluginId() === id) {
      this.inspectedPluginId.set(null);
    }
    this.plugins.update((curr) => curr.filter((p) => p.id !== id));
  }

  openInspector(id: string): void {
    this.inspectedPluginId.set(id);
  }

  closeInspector(): void {
    this.inspectedPluginId.set(null);
  }

  newBattleRound(): void {
    this.battleTurns.set([]);
    this.blindPair.set(pickBlindPair(ARENA_MODELS));
  }

  clearSideBySide(): void {
    this.sideTurns.set([]);
  }

  clearChat(): void {
    this.chatMessages.set([]);
  }

  resetLeaderboard(): void {
    this.leaderboard.set(INITIAL_LEADERBOARD);
    if (this.isBrowser) {
      try {
        localStorage.removeItem(LEADERBOARD_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
  }

  private buildImagePayloads(): {mimeType: string; data: string}[] {
    return this.activePlugins()
      .filter((p) => p.kind === 'image' && p.base64Data)
      .slice(0, 4)
      .map((p) => ({
        mimeType: p.mimeType || 'image/png',
        data: p.base64Data!,
      }));
  }

  private async callModel(
    modelId: string,
    prompt: string,
    options?: {
      systemInstructionOverride?: string;
      history?: {role: 'user' | 'model'; text: string}[];
    },
  ): Promise<GenerateApiResponse> {
    const pluginContext = buildPluginPromptContext(this.plugins());
    const images = this.buildImagePayloads();
    try {
      return await firstValueFrom(
        this.http.post<GenerateApiResponse>('/api/arena/generate', {
          modelId,
          prompt,
          pluginContext,
          images,
          systemInstructionOverride: options?.systemInstructionOverride,
          history: options?.history,
        }),
      );
    } catch (err: unknown) {
      const httpErr = err as {error?: {error?: string}; message?: string};
      const message =
        httpErr?.error?.error ||
        httpErr?.message ||
        'Request to Gemini Arena server failed.';
      return {
        modelId,
        backendModel: 'gemini-4-hydrogen',
        text: '',
        latencyMs: 0,
        error: message,
      };
    }
  }

  async submitBattlePrompt(promptText: string): Promise<void> {
    const prompt = promptText.trim();
    if (!prompt || this.battleLoadingA() || this.battleLoadingB()) return;

    const [modelA, modelB] = this.blindPair();
    const pluginNames = this.activePlugins().map((p) => p.name);
    const turnId = `turn_${Date.now()}`;

    const initialTurn: ArenaTurn = {
      id: turnId,
      prompt,
      pluginNames,
      timestamp: Date.now(),
      revealed: false,
    };

    this.battleTurns.update((curr) => [...curr, initialTurn]);
    this.battleLoadingA.set(true);
    this.battleLoadingB.set(true);

    const historyA = this.battleTurns()
      .slice(0, -1)
      .flatMap((t) =>
        t.responseA?.text
          ? [
              {role: 'user' as const, text: t.prompt},
              {role: 'model' as const, text: t.responseA.text},
            ]
          : [],
      );
    const historyB = this.battleTurns()
      .slice(0, -1)
      .flatMap((t) =>
        t.responseB?.text
          ? [
              {role: 'user' as const, text: t.prompt},
              {role: 'model' as const, text: t.responseB.text},
            ]
          : [],
      );

    const reqA = this.callModel(modelA.id, prompt, {history: historyA}).then(
      (res) => {
        this.battleTurns.update((curr) =>
          curr.map((t) =>
            t.id === turnId
              ? {
                  ...t,
                  responseA: {
                    modelId: modelA.id,
                    text: res.text,
                    latencyMs: res.latencyMs,
                    error: res.error,
                  },
                }
              : t,
          ),
        );
        this.battleLoadingA.set(false);
      },
    );

    const reqB = this.callModel(modelB.id, prompt, {history: historyB}).then(
      (res) => {
        this.battleTurns.update((curr) =>
          curr.map((t) =>
            t.id === turnId
              ? {
                  ...t,
                  responseB: {
                    modelId: modelB.id,
                    text: res.text,
                    latencyMs: res.latencyMs,
                    error: res.error,
                  },
                }
              : t,
          ),
        );
        this.battleLoadingB.set(false);
      },
    );

    await Promise.all([reqA, reqB]);
  }

  castBattleVote(turnId: string, winner: BattleWinner): void {
    const turn = this.battleTurns().find((t) => t.id === turnId);
    if (!turn || turn.vote) return;

    const [modelA, modelB] = this.blindPair();
    const detectedCat = this.inferBattleCategory();

    this.battleTurns.update((curr) =>
      curr.map((t) =>
        t.id === turnId ? {...t, vote: winner, revealed: true} : t,
      ),
    );

    const nextBoard = applyBattleVote(
      this.leaderboard(),
      modelA.id,
      modelB.id,
      winner,
      detectedCat,
    );
    this.leaderboard.set(nextBoard);
    if (this.isBrowser) {
      try {
        localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(nextBoard));
      } catch {
        // Ignore
      }
    }
  }

  private inferBattleCategory(): LeaderboardCategory {
    const kinds = new Set(this.activePlugins().map((p) => p.kind));
    if (kinds.has('apk') || kinds.has('zip')) return 'packages';
    if (kinds.has('glb') || kinds.has('obj') || kinds.has('gltf')) return 'spatial';
    if (kinds.has('code')) return 'coding';
    return 'overall';
  }

  async submitSideBySidePrompt(promptText: string): Promise<void> {
    const prompt = promptText.trim();
    if (!prompt || this.sideLoadingA() || this.sideLoadingB()) return;

    const modelAId = this.sideModelAId();
    const modelBId = this.sideModelBId();
    const pluginNames = this.activePlugins().map((p) => p.name);
    const turnId = `side_${Date.now()}`;

    this.sideTurns.update((curr) => [
      ...curr,
      {
        id: turnId,
        prompt,
        pluginNames,
        timestamp: Date.now(),
        revealed: true,
      },
    ]);

    this.sideLoadingA.set(true);
    this.sideLoadingB.set(true);

    const reqA = this.callModel(modelAId, prompt).then((res) => {
      this.sideTurns.update((curr) =>
        curr.map((t) =>
          t.id === turnId
            ? {
                ...t,
                responseA: {
                  modelId: modelAId,
                  text: res.text,
                  latencyMs: res.latencyMs,
                  error: res.error,
                },
              }
            : t,
        ),
      );
      this.sideLoadingA.set(false);
    });

    const reqB = this.callModel(modelBId, prompt).then((res) => {
      this.sideTurns.update((curr) =>
        curr.map((t) =>
          t.id === turnId
            ? {
                ...t,
                responseB: {
                  modelId: modelBId,
                  text: res.text,
                  latencyMs: res.latencyMs,
                  error: res.error,
                },
              }
            : t,
        ),
      );
      this.sideLoadingB.set(false);
    });

    await Promise.all([reqA, reqB]);
  }

  async submitChatMessage(promptText: string): Promise<void> {
    const prompt = promptText.trim();
    if (!prompt || this.chatLoading()) return;

    const modelId = this.chatModelId();
    const pluginNames = this.activePlugins().map((p) => p.name);
    const history = this.chatMessages().map((m) => ({
      role: m.role === 'user' ? ('user' as const) : ('model' as const),
      text: m.text,
    }));

    this.chatMessages.update((curr) => [
      ...curr,
      {
        id: `user_${Date.now()}`,
        role: 'user',
        text: prompt,
        pluginNames,
        timestamp: Date.now(),
      },
    ]);

    this.chatLoading.set(true);
    const res = await this.callModel(modelId, prompt, {history});
    this.chatMessages.update((curr) => [
      ...curr,
      {
        id: `asst_${Date.now()}`,
        role: 'assistant',
        text: res.text,
        modelId,
        latencyMs: res.latencyMs,
        error: res.error,
        timestamp: Date.now(),
      },
    ]);
    this.chatLoading.set(false);
  }

  async runSelectedTool(promptText: string): Promise<void> {
    const tool = this.selectedTool();
    const prompt = (promptText || tool.defaultPrompt).trim();
    const modelId = this.toolModelId();
    const model = this.models.find((m) => m.id === modelId) ?? this.models[0];

    this.toolLoading.set(true);
    const res = await this.callModel(modelId, prompt, {
      systemInstructionOverride: tool.systemInstruction,
    });
    this.toolOutput.set({
      toolTitle: tool.title,
      modelName: model.name,
      text: res.text,
      latencyMs: res.latencyMs,
      error: res.error,
    });
    this.toolLoading.set(false);
  }

  getModelName(modelId: string): string {
    return this.models.find((m) => m.id === modelId)?.name ?? modelId;
  }
}
