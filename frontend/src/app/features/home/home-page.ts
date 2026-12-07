import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ApiError } from '../../core/http/api-error';
import { HealthApi } from './data-access/health.api';

@Component({
  selector: 'app-home-page',
  imports: [DatePipe, RouterLink],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly health = inject(HealthApi).statusResource();

  protected readonly errorMessage = computed(() => {
    const error = this.health.error();
    if (!error) return null;
    return error instanceof ApiError ? error.message : 'Error desconocido';
  });
}
