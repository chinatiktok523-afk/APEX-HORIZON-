import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ArenaStore} from '../state/arena-store';
import {formatBytes} from '../core/file-plugin-parser';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-plugin-composer',
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    <div
      class="rounded-2xl border bg-white transition-colors dark:bg-zinc-900"
      [class.border-blue-500]="draggingOver()"
      [class.border-zinc-200]="!draggingOver()"
      [class.dark:border-zinc-800]="!draggingOver()"
      (dragover)="onDragOver($event)"
      (dragleave)="onDragLeave($event)"
      (drop)="onDrop($event)"
    >
      <!-- Active Plugged-in Files Bar -->
      @if (store.plugins().length > 0) {
        <div class="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-3.5 py-2.5 dark:border-zinc-800">
          @for (plugin of store.plugins(); track plugin.id) {
            <div
              class="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors"
              [class.border-emerald-300]="plugin.enabled"
              [class.bg-emerald-50/70]="plugin.enabled"
              [class.dark:border-emerald-800]="plugin.enabled"
              [class.dark:bg-emerald-950/40]="plugin.enabled"
              [class.border-zinc-200]="!plugin.enabled"
              [class.bg-zinc-50]="!plugin.enabled"
              [class.opacity-60]="!plugin.enabled"
              [class.dark:border-zinc-700]="!plugin.enabled"
              [class.dark:bg-zinc-800/50]="!plugin.enabled"
            >
              <button
                type="button"
                (click)="store.togglePlugin(plugin.id)"
                [attr.aria-label]="(plugin.enabled ? 'Disable plugin ' : 'Enable plugin ') + plugin.name"
                [title]="plugin.enabled ? 'Plugged into models (click to bypass)' : 'Bypassed (click to plug in)'"
                class="inline-flex items-center text-emerald-700 dark:text-emerald-300"
              >
                <mat-icon class="!text-[15px] !w-4 !h-4">
                  {{ plugin.enabled ? 'power' : 'power_off' }}
                </mat-icon>
              </button>
              <span class="font-mono text-[10px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                {{ plugin.extension || plugin.kind }}
              </span>
              <button
                type="button"
                (click)="store.openInspector(plugin.id)"
                [attr.aria-label]="'Inspect plugin ' + plugin.name"
                class="max-w-[160px] truncate font-medium text-zinc-900 hover:underline dark:text-zinc-100"
              >
                {{ plugin.name }}
              </button>
              <span class="hidden sm:inline font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                · {{ formatSize(plugin.sizeBytes) }}
              </span>
              <button
                type="button"
                (click)="store.removePlugin(plugin.id)"
                [attr.aria-label]="'Remove plugin ' + plugin.name"
                class="ml-0.5 inline-flex items-center rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
              >
                <mat-icon class="!text-[14px] !w-3.5 !h-3.5">close</mat-icon>
              </button>
            </div>
          }
        </div>
      }

      <!-- Prompt Textarea -->
      <div class="px-3.5 pt-3 pb-2">
        <label [attr.for]="inputId()" class="sr-only">Prompt</label>
        <textarea
          [id]="inputId()"
          [formControl]="promptControl"
          rows="2"
          [placeholder]="placeholder()"
          (keydown)="onKeyDown($event)"
          class="w-full resize-none bg-transparent text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
        ></textarea>
      </div>

      <!-- Bottom Action Row -->
      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 px-3 py-2 dark:border-zinc-800/80">
        <div class="flex flex-wrap items-center gap-1.5">
          <input
            #fileInput
            type="file"
            multiple
            class="hidden"
            aria-label="Upload file plugins"
            (change)="onFilesSelected($event)"
          />
          <button
            type="button"
            (click)="triggerUpload()"
            class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">extension</mat-icon>
            <span>Plug File (APK, ZIP, GLB, OBJ, All)</span>
          </button>

          <div class="hidden md:flex items-center gap-1 pl-1">
            <span class="text-xs text-zinc-400 dark:text-zinc-500">Samples:</span>
            @for (sample of store.samplePlugins; track sample.filename) {
              <button
                type="button"
                (click)="store.attachSamplePlugin(sample)"
                class="rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                {{ sample.label }}
              </button>
            }
          </div>
        </div>

        <button
          type="button"
          [disabled]="busy() || !promptControl.value.trim()"
          (click)="submit()"
          class="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-950 px-4 text-xs font-medium text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          <mat-icon class="!text-[16px] !w-4 !h-4">
            {{ busy() ? 'hourglass_top' : 'send' }}
          </mat-icon>
          <span>{{ busy() ? 'Running...' : submitLabel() }}</span>
        </button>
      </div>
    </div>
  `,
})
export class PluginComposer {
  readonly store = inject(ArenaStore);
  readonly placeholder = input<string>(
    'Ask anything or drop .apk, .zip, .glb, .obj, .gkb, code, or image plugins directly into the models...',
  );
  readonly submitLabel = input<string>('Send');
  readonly busy = input<boolean>(false);
  readonly inputId = input<string>('arena-prompt-input');
  readonly submitted = output<string>();

  readonly promptControl = new FormControl<string>('', {nonNullable: true});
  readonly draggingOver = signal<boolean>(false);

  private readonly fileInputRef =
    viewChild<ElementRef<HTMLInputElement>>('fileInput');

  setPromptText(value: string): void {
    this.promptControl.setValue(value);
  }

  triggerUpload(): void {
    this.fileInputRef()?.nativeElement.click();
  }

  async onFilesSelected(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    if (inputEl.files && inputEl.files.length > 0) {
      await this.store.attachFiles(inputEl.files);
      inputEl.value = '';
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.draggingOver.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.draggingOver.set(false);
  }

  async onDrop(event: DragEvent): Promise<void> {
    event.preventDefault();
    this.draggingOver.set(false);
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      await this.store.attachFiles(event.dataTransfer.files);
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.submit();
    }
  }

  submit(): void {
    const text = this.promptControl.value.trim();
    if (!text || this.busy()) return;
    this.submitted.emit(text);
    this.promptControl.setValue('');
  }

  formatSize(bytes: number): string {
    return formatBytes(bytes);
  }
}
