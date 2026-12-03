import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ArenaStore} from '../state/arena-store';
import {FormattedOutput} from './formatted-output';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-tools-view',
  imports: [ReactiveFormsModule, MatIconModule, FormattedOutput],
  template: `
    <div class="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <h2 class="font-display text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Free AI Tools & Direct File Analyzers
        </h2>
        <p class="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Purpose-built free workflows wired directly to your APK, ZIP, GLB, OBJ, GKB, and code plugins.
        </p>
      </div>

      <!-- Tool Grid -->
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        @for (tool of store.tools; track tool.id) {
          <button
            type="button"
            (click)="chooseTool(tool.id)"
            class="flex flex-col items-start rounded-xl border p-4 text-left transition-colors"
            [class.border-blue-600]="store.selectedToolId() === tool.id"
            [class.bg-blue-50/40]="store.selectedToolId() === tool.id"
            [class.dark:border-blue-500]="store.selectedToolId() === tool.id"
            [class.dark:bg-blue-950/30]="store.selectedToolId() === tool.id"
            [class.border-zinc-200]="store.selectedToolId() !== tool.id"
            [class.bg-white]="store.selectedToolId() !== tool.id"
            [class.hover:bg-zinc-50]="store.selectedToolId() !== tool.id"
            [class.dark:border-zinc-800]="store.selectedToolId() !== tool.id"
            [class.dark:bg-zinc-900]="store.selectedToolId() !== tool.id"
            [class.dark:hover:bg-zinc-800/60]="store.selectedToolId() !== tool.id"
          >
            <span class="text-xs text-zinc-500 dark:text-zinc-400">
              {{ tool.category }}
            </span>
            <h3 class="mt-1 font-display text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {{ tool.title }}
            </h3>
            <p class="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {{ tool.subtitle }}
            </p>
          </button>
        }
      </div>

      <!-- Selected Tool Workbench -->
      <div class="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-zinc-100 pb-4 dark:border-zinc-800">
          <div>
            <h3 class="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
              {{ store.selectedTool().title }}
            </h3>
            <p class="text-xs text-zinc-500 dark:text-zinc-400">
              {{ store.activePlugins().length }} active file {{ store.activePlugins().length === 1 ? 'plugin' : 'plugins' }} connected
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <label for="tool-model-select" class="text-xs text-zinc-500 dark:text-zinc-400">
              Model
            </label>
            <select
              id="tool-model-select"
              [formControl]="modelControl"
              class="h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              @for (m of store.models; track m.id) {
                <option [value]="m.id">{{ m.name }}</option>
              }
            </select>
          </div>
        </div>

        <div class="mt-4 space-y-4">
          <!-- Quick file attach row -->
          <div class="flex flex-wrap items-center gap-2">
            <input
              #toolFileInput
              type="file"
              multiple
              class="hidden"
              aria-label="Attach files for tool"
              (change)="onFilesSelected($event)"
            />
            <button
              type="button"
              (click)="triggerUpload()"
              class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4">upload_file</mat-icon>
              <span>Attach Plugin File</span>
            </button>
            @for (sample of store.samplePlugins; track sample.filename) {
              <button
                type="button"
                (click)="store.attachSamplePlugin(sample)"
                class="h-9 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                + {{ sample.label }}
              </button>
            }
          </div>

          @if (store.plugins().length > 0) {
            <div class="flex flex-wrap gap-2">
              @for (plugin of store.plugins(); track plugin.id) {
                <button
                  type="button"
                  (click)="store.openInspector(plugin.id)"
                  class="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-800 hover:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <span class="font-mono text-[10px] uppercase text-zinc-500">{{ plugin.extension || plugin.kind }}</span>
                  <span>{{ plugin.name }}</span>
                </button>
              }
            </div>
          }

          <div>
            <label for="tool-prompt-input" class="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Tool Instructions
            </label>
            <textarea
              id="tool-prompt-input"
              [formControl]="promptControl"
              rows="3"
              class="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            ></textarea>
          </div>

          <div class="flex justify-end">
            <button
              type="button"
              [disabled]="store.toolLoading()"
              (click)="runTool()"
              class="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-950 px-5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4">
                {{ store.toolLoading() ? 'hourglass_top' : 'play_arrow' }}
              </mat-icon>
              <span>{{ store.toolLoading() ? 'Analyzing...' : 'Run Tool' }}</span>
            </button>
          </div>
        </div>

        @if (store.toolLoading()) {
          <div class="mt-5 space-y-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <div class="h-4 w-1/3 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800"></div>
            <div class="h-4 w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800"></div>
            <div class="h-4 w-5/6 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800"></div>
          </div>
        } @else if (store.toolOutput(); as out) {
          <div class="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div class="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span class="font-medium text-zinc-900 dark:text-zinc-100">
                {{ out.toolTitle }} · {{ out.modelName }}
              </span>
              <span class="font-mono tabular-nums">{{ out.latencyMs }} ms</span>
            </div>
            @if (out.error) {
              <div class="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                {{ out.error }}
              </div>
            } @else {
              <app-formatted-output [content]="out.text" />
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class ToolsView {
  readonly store = inject(ArenaStore);
  readonly promptControl = new FormControl<string>(
    this.store.selectedTool().defaultPrompt,
    {nonNullable: true},
  );
  readonly modelControl = new FormControl<string>(
    this.store.toolModelId(),
    {nonNullable: true},
  );

  private readonly fileInputRef =
    viewChild<ElementRef<HTMLInputElement>>('toolFileInput');

  constructor() {
    this.modelControl.valueChanges.subscribe((id) => {
      this.store.toolModelId.set(id);
    });
    effect(() => {
      const tool = this.store.selectedTool();
      this.promptControl.setValue(tool.defaultPrompt);
      this.modelControl.setValue(this.store.toolModelId(), {emitEvent: false});
    });
  }

  chooseTool(toolId: string): void {
    this.store.selectTool(toolId);
  }

  triggerUpload(): void {
    this.fileInputRef()?.nativeElement.click();
  }

  async onFilesSelected(event: Event): Promise<void> {
    const el = event.target as HTMLInputElement;
    if (el.files && el.files.length > 0) {
      await this.store.attachFiles(el.files);
      el.value = '';
    }
  }

  runTool(): void {
    void this.store.runSelectedTool(this.promptControl.value);
  }
}
