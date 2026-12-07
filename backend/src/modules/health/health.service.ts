export interface HealthStatus {
  status: 'ok';
  uptime: number;
  timestamp: string;
}

export class HealthService {
  getStatus(): HealthStatus {
    return {
      status: 'ok',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
