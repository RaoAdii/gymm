import { HealthController } from './health.controller';
import type { HealthService } from './health.service';
import { vi } from 'vitest';

describe('HealthController', () => {
  let controller: HealthController;
  let mockCheck: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockCheck = vi.fn().mockResolvedValue({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: 100,
      checks: {
        database: { status: 'up' as const, latencyMs: 5 },
        memory: { used: 100, total: 1000, percentage: 10 },
      },
    });

    const mockHealthService = {
      check: mockCheck,
    } as unknown as HealthService;

    controller = new HealthController(mockHealthService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('check', () => {
    it('should return health check result', async () => {
      const result = await controller.check();
      expect(result).toEqual(await mockCheck());
      expect(mockCheck).toHaveBeenCalled();
    });
  });
});
