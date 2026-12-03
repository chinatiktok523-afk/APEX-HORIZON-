import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ArenaStore} from '../state/arena-store';
import {formatBytes} from '../core/file-plugin-parser';
import {MeshPreview} from './mesh-preview';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-plugin-inspector',
  imports: [MatIconModule, MeshPreview],
  template: `
    @if (store.inspectedPlugin(); as plugin) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="'Inspect plugin ' + plugin.name"
      >
        <div class="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {{ plugin.extension || plugin.kind }}
                </span>
                <h2 class="truncate font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
                  {{ plugin.name }}
                </h2>
              </div>
              <p class="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {{ plugin.summary }} · {{ formatSize(plugin.sizeBytes) }}
              </p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button
                type="button"
                (click)="store.togglePlugin(plugin.id)"
                class="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors"
                [class.border-emerald-600]="plugin.enabled"
                [class.bg-emerald-50]="plugin.enabled"
                [class.text-emerald-700]="plugin.enabled"
                [class.dark:bg-emerald-950]="plugin.enabled"
                [class.dark:text-emerald-300]="plugin.enabled"
                [class.border-zinc-300]="!plugin.enabled"
                [class.text-zinc-600]="!plugin.enabled"
                [class.dark:border-zinc-700]="!plugin.enabled"
                [class.dark:text-zinc-400]="!plugin.enabled"
              >
                <mat-icon class="!text-[15px] !w-4 !h-4">{{ plugin.enabled ? 'power' : 'power_off' }}</mat-icon>
                <span>{{ plugin.enabled ? 'Plugged In' : 'Bypassed' }}</span>
              </button>
              <button
                type="button"
                (click)="store.closeInspector()"
                aria-label="Close plugin inspector"
                class="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <mat-icon>close</mat-icon>
              </button>
            </div>
          </div>

          <!-- Body -->
          <div class="flex-1 space-y-5 overflow-y-auto p-5">
            @if (plugin.parseError) {
              <div class="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                Parser fallback note: {{ plugin.parseError }}
              </div>
            }

            @if (plugin.meshInfo; as mesh) {
              <app-mesh-preview [mesh]="mesh" />

              <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div class="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div class="text-xs text-zinc-500 dark:text-zinc-400">Vertices</div>
                  <div class="mt-0.5 font-mono text-base font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {{ mesh.vertices.toLocaleString() }}
                  </div>
                </div>
                <div class="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div class="text-xs text-zinc-500 dark:text-zinc-400">Faces / Tris</div>
                  <div class="mt-0.5 font-mono text-base font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {{ mesh.faces.toLocaleString() }}
                  </div>
                </div>
                <div class="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div class="text-xs text-zinc-500 dark:text-zinc-400">Normals</div>
                  <div class="mt-0.5 font-mono text-base font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {{ mesh.normals.toLocaleString() }}
                  </div>
                </div>
                <div class="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div class="text-xs text-zinc-500 dark:text-zinc-400">UV Coords</div>
                  <div class="mt-0.5 font-mono text-base font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {{ mesh.uvs.toLocaleString() }}
                  </div>
                </div>
              </div>

              <div class="grid gap-3 sm:grid-cols-2 text-xs">
                <div class="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div class="font-medium text-zinc-900 dark:text-zinc-100">Meshes & Materials</div>
                  <p class="mt-1 text-zinc-600 dark:text-zinc-400">
                    Meshes: {{ mesh.meshNames.join(', ') || 'Default' }}
                  </p>
                  <p class="mt-1 text-zinc-600 dark:text-zinc-400">
                    Materials: {{ mesh.materialNames.join(', ') || 'None' }}
                  </p>
                </div>
                @if (mesh.boundingBox; as box) {
                  <div class="rounded-lg border border-zinc-200 p-3 font-mono dark:border-zinc-800">
                    <div class="font-sans font-medium text-zinc-900 dark:text-zinc-100">Bounding Box</div>
                    <p class="mt-1 text-zinc-600 dark:text-zinc-400">Min: [{{ box.min.join(', ') }}]</p>
                    <p class="mt-1 text-zinc-600 dark:text-zinc-400">Max: [{{ box.max.join(', ') }}]</p>
                  </div>
                }
              </div>
            }

            @if (plugin.apkInfo; as apk) {
              <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div class="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div class="text-xs text-zinc-500 dark:text-zinc-400">Manifest</div>
                  <div class="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {{ apk.hasManifest ? 'Detected' : 'Missing' }}
                  </div>
                </div>
                <div class="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div class="text-xs text-zinc-500 dark:text-zinc-400">DEX Bytecode</div>
                  <div class="mt-0.5 font-mono text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {{ apk.dexCount }} files
                  </div>
                </div>
                <div class="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div class="text-xs text-zinc-500 dark:text-zinc-400">Native ABIs</div>
                  <div class="mt-0.5 font-mono text-xs font-medium text-zinc-950 dark:text-zinc-50">
                    {{ apk.nativeAbis.join(', ') || 'Pure Java/Kotlin' }}
                  </div>
                </div>
                <div class="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div class="text-xs text-zinc-500 dark:text-zinc-400">Signature</div>
                  <div class="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {{ apk.hasSignature ? 'Signed' : 'Unsigned' }}
                  </div>
                </div>
              </div>

              @if (apk.permissions.length > 0) {
                <div class="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div class="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    Detected Permissions ({{ apk.permissions.length }})
                  </div>
                  <ul class="mt-2 space-y-1 font-mono text-xs text-zinc-600 dark:text-zinc-400">
                    @for (perm of apk.permissions; track perm) {
                      <li class="break-all">{{ perm }}</li>
                    }
                  </ul>
                </div>
              }
            }

            @if (plugin.entries && plugin.entries.length > 0) {
              <div class="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
                <div class="border-b border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                  Archive File Tree ({{ plugin.totalEntries }} files)
                </div>
                <div class="max-h-56 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
                  @for (entry of plugin.entries; track entry.path) {
                    <div class="flex items-center justify-between px-3 py-1.5 text-xs">
                      <span class="truncate font-mono text-zinc-800 dark:text-zinc-200">{{ entry.path }}</span>
                      <span class="ml-4 shrink-0 font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                        {{ entry.isDir ? 'dir' : formatSize(entry.size) }}
                      </span>
                    </div>
                  }
                </div>
              </div>
            }

            @if (plugin.base64Data) {
              <div class="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                <img
                  [src]="'data:' + plugin.mimeType + ';base64,' + plugin.base64Data"
                  [alt]="plugin.name"
                  referrerpolicy="no-referrer"
                  class="mx-auto max-h-72 rounded object-contain"
                />
              </div>
            }

            @if (plugin.textPreview || plugin.hexPreview) {
              <div class="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
                <div class="border-b border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                  {{ plugin.hexPreview && !plugin.textPreview ? 'Hex Header Preview' : 'Extracted Content Preview' }}
                </div>
                <pre class="max-h-56 overflow-auto bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-200">{{ plugin.textPreview || plugin.hexPreview }}</pre>
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class PluginInspector {
  readonly store = inject(ArenaStore);

  formatSize(bytes: number): string {
    return formatBytes(bytes);
  }
}
