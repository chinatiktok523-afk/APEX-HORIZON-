import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ArenaStore} from '../state/arena-store';
import {LeaderboardCategory, LeaderboardEntry} from '../core/models';
import {getCategoryRating} from '../core/elo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-leaderboard-view',
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    <div class="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="font-display text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Arena Elo Leaderboard
          </h2>
          <p class="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Live Bradley-Terry & Elo rankings updated from your blind battle votes across text, code, packages, and 3D tasks.
          </p>
        </div>
        <button
          type="button"
          (click)="store.resetLeaderboard()"
          class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <mat-icon class="!text-[16px] !w-4 !h-4">restart_alt</mat-icon>
          <span>Reset Votes</span>
        </button>
      </div>

      <!-- Filter Tabs & Search -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
          @for (cat of categories; track cat.id) {
            <button
              type="button"
              (click)="store.leaderboardCategory.set(cat.id)"
              class="rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              [class.bg-white]="store.leaderboardCategory() === cat.id"
              [class.text-zinc-950]="store.leaderboardCategory() === cat.id"
              [class.shadow-xs]="store.leaderboardCategory() === cat.id"
              [class.dark:bg-zinc-800]="store.leaderboardCategory() === cat.id"
              [class.dark:text-zinc-50]="store.leaderboardCategory() === cat.id"
              [class.text-zinc-600]="store.leaderboardCategory() !== cat.id"
              [class.hover:text-zinc-950]="store.leaderboardCategory() !== cat.id"
              [class.dark:text-zinc-400]="store.leaderboardCategory() !== cat.id"
              [class.dark:hover:text-zinc-100]="store.leaderboardCategory() !== cat.id"
            >
              {{ cat.label }}
            </button>
          }
        </div>

        <div class="relative w-full sm:w-64">
          <label for="leaderboard-search" class="sr-only">Filter models</label>
          <mat-icon class="pointer-events-none absolute left-3 top-2.5 !text-[16px] !w-4 !h-4 text-zinc-400">
            search
          </mat-icon>
          <input
            id="leaderboard-search"
            type="search"
            [formControl]="searchControl"
            placeholder="Filter models..."
            class="h-9 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>
      </div>

      <!-- Leaderboard Table -->
      <div class="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table class="w-full border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
              <th class="px-4 py-3 w-16">Rank</th>
              <th class="px-4 py-3">Model</th>
              <th class="px-4 py-3 text-right">Arena Elo</th>
              <th class="px-4 py-3 text-right hidden sm:table-cell">Wins</th>
              <th class="px-4 py-3 text-right hidden sm:table-cell">Losses</th>
              <th class="px-4 py-3 text-right hidden md:table-cell">Win Rate</th>
              <th class="px-4 py-3 text-right">Votes</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-100 dark:divide-zinc-800">
            @for (entry of store.sortedLeaderboard(); track entry.modelId; let idx = $index) {
              <tr class="h-11 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 transition-colors">
                <td class="px-4 py-2.5 font-mono text-xs font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
                  #{{ idx + 1 }}
                </td>
                <td class="px-4 py-2.5">
                  <div class="font-medium text-zinc-950 dark:text-zinc-100">{{ entry.name }}</div>
                  <div class="text-xs text-zinc-500 dark:text-zinc-400">
                    {{ entry.provider }} · {{ entry.tier }} Tier
                  </div>
                </td>
                <td class="px-4 py-2.5 text-right font-mono text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                  {{ ratingFor(entry) }}
                </td>
                <td class="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400 hidden sm:table-cell">
                  {{ entry.wins }}
                </td>
                <td class="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400 hidden sm:table-cell">
                  {{ entry.losses }}
                </td>
                <td class="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300 hidden md:table-cell">
                  {{ winRate(entry) }}%
                </td>
                <td class="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                  {{ entry.votes }}
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="px-4 py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  No models matched your search filter.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class LeaderboardView {
  readonly store = inject(ArenaStore);
  readonly searchControl = new FormControl<string>('', {nonNullable: true});

  readonly categories: {id: LeaderboardCategory; label: string}[] = [
    {id: 'overall', label: 'Overall'},
    {id: 'packages', label: 'Packages & APK'},
    {id: 'spatial', label: '3D & Spatial'},
    {id: 'coding', label: 'Coding'},
  ];

  constructor() {
    this.searchControl.valueChanges.subscribe((val) => {
      this.store.leaderboardSearch.set(val);
    });
  }

  ratingFor(entry: LeaderboardEntry): number {
    return getCategoryRating(entry, this.store.leaderboardCategory());
  }

  winRate(entry: LeaderboardEntry): string {
    if (entry.votes === 0) return '0.0';
    return ((entry.wins / entry.votes) * 100).toFixed(1);
  }
}
