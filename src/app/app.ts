import {ChangeDetectionStrategy, Component, inject, viewChild} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ArenaMode, BattleWinner} from './core/models';
import {ArenaStore} from './state/arena-store';
import {FormattedOutput} from './components/formatted-output';
import {LeaderboardView} from './components/leaderboard-view';
import {PluginComposer} from './components/plugin-composer';
import {PluginInspector} from './components/plugin-inspector';
import {ToolsView} from './components/tools-view';

interface NavItem {
  id: ArenaMode;
  label: string;
  icon: string;
  description: string;
}

interface StarterScenario {
  title: string;
  subtitle: string;
  sampleFilename?: string;
  prompt: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    FormattedOutput,
    LeaderboardView,
    PluginComposer,
    PluginInspector,
    ToolsView,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly store = inject(ArenaStore);

  private readonly composerRef = viewChild<PluginComposer>('composer');

  readonly navItems: NavItem[] = [
    {
      id: 'battle',
      label: 'Battle',
      icon: 'compare',
      description: 'Blind A/B model comparison with live Elo voting',
    },
    {
      id: 'side-by-side',
      label: 'Side-by-Side',
      icon: 'view_column',
      description: 'Pick two models directly and compare responses',
    },
    {
      id: 'chat',
      label: 'Direct Chat',
      icon: 'chat_bubble_outline',
      description: '1-on-1 conversation with attached file plugins',
    },
    {
      id: 'tools',
      label: 'Free AI Tools',
      icon: 'build',
      description: 'APK, ZIP, GLB, OBJ & binary analyzers',
    },
    {
      id: 'leaderboard',
      label: 'Leaderboard',
      icon: 'leaderboard',
      description: 'Live model rankings across categories',
    },
  ];

  readonly starterScenarios: StarterScenario[] = [
    {
      title: 'Audit an Android .APK Plugin',
      subtitle: 'Inspect permissions, DEX layout, and native ABIs',
      sampleFilename: 'field-scanner-v2.apk',
      prompt:
        'Audit the attached APK plugin. Summarize its permissions, native ABIs, DEX setup, and highlight any security or bundle size recommendations.',
    },
    {
      title: 'Analyze a 3D .GLB / .OBJ Mesh',
      subtitle: 'Check vertices, triangles, materials & WebGL budget',
      sampleFilename: 'telemetry-beacon.glb',
      prompt:
        'Inspect the attached 3D GLB plugin. Review vertex and triangle counts, material configuration, bounding box scale, and mobile WebGL readiness.',
    },
    {
      title: 'Map a Source .ZIP Archive',
      subtitle: 'Review project structure, dependencies, and entry points',
      sampleFilename: 'edge-worker-bundle.zip',
      prompt:
        'Examine the attached ZIP archive plugin. Explain the package structure, dependencies, and suggest two concrete code improvements.',
    },
    {
      title: 'Compare TypeScript Algorithms',
      subtitle: 'Test reasoning clarity and code correctness side-by-side',
      prompt:
        'Write a clean, type-safe TypeScript LRU cache with O(1) get and put operations, and briefly explain its memory trade-offs.',
    },
  ];

  readonly sideModelAControl = new FormControl<string>(this.store.sideModelAId(), {
    nonNullable: true,
  });
  readonly sideModelBControl = new FormControl<string>(this.store.sideModelBId(), {
    nonNullable: true,
  });
  readonly chatModelControl = new FormControl<string>(this.store.chatModelId(), {
    nonNullable: true,
  });

  readonly voteOptions: {id: BattleWinner; label: string; icon: string}[] = [
    {id: 'A', label: 'Model A is better', icon: 'thumb_up'},
    {id: 'B', label: 'Model B is better', icon: 'thumb_up'},
    {id: 'tie', label: 'Tie', icon: 'handshake'},
    {id: 'both_bad', label: 'Both are bad', icon: 'thumb_down'},
  ];

  constructor() {
    this.sideModelAControl.valueChanges.subscribe((val) => {
      this.store.sideModelAId.set(val);
    });
    this.sideModelBControl.valueChanges.subscribe((val) => {
      this.store.sideModelBId.set(val);
    });
    this.chatModelControl.valueChanges.subscribe((val) => {
      this.store.chatModelId.set(val);
    });
  }

  activeNavDescription(): string {
    return (
      this.navItems.find((n) => n.id === this.store.mode())?.description ?? ''
    );
  }

  activeNavLabel(): string {
    return this.navItems.find((n) => n.id === this.store.mode())?.label ?? '';
  }

  async applyScenario(scenario: StarterScenario): Promise<void> {
    if (scenario.sampleFilename) {
      const sample = this.store.samplePlugins.find(
        (s) => s.filename === scenario.sampleFilename,
      );
      if (sample) {
        await this.store.attachSamplePlugin(sample);
      }
    }
    this.composerRef()?.setPromptText(scenario.prompt);
  }

  handleComposerSubmit(prompt: string): void {
    const mode = this.store.mode();
    if (mode === 'battle') {
      void this.store.submitBattlePrompt(prompt);
    } else if (mode === 'side-by-side') {
      void this.store.submitSideBySidePrompt(prompt);
    } else if (mode === 'chat') {
      void this.store.submitChatMessage(prompt);
    }
  }

  resetCurrentView(): void {
    const mode = this.store.mode();
    if (mode === 'battle') {
      this.store.newBattleRound();
    } else if (mode === 'side-by-side') {
      this.store.clearSideBySide();
    } else if (mode === 'chat') {
      this.store.clearChat();
    }
  }

  currentBlindModelAName(): string {
    return this.store.blindPair()[0].name;
  }

  currentBlindModelBName(): string {
    return this.store.blindPair()[1].name;
  }

  isTurnLatest(index: number, total: number): boolean {
    return index === total - 1;
  }
}
