import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { SettingsService } from './settings.service';

const settingsPath = resolve(__dirname, '.settings-test.json');

describe('SettingsService', () => {
  let service: SettingsService;

  beforeEach(async () => {
    process.env.SETTINGS_FILE_PATH = settingsPath;
    await rm(settingsPath, { force: true });
    service = new SettingsService();
  });

  afterEach(async () => {
    await rm(settingsPath, { force: true });
    delete process.env.SETTINGS_FILE_PATH;
  });

  it('initializes normalized defaults and merges partial nested updates', async () => {
    const initial = await service.get();
    expect(initial.subscriptions).toEqual({ expiring_days: 7 });
    expect(initial.payments).toEqual({ provider: 'stripe' });

    const updated = await service.update({
      general: { gym_name: 'IronPulse' },
      charges: { discounts: [{ name: 'Student', value: 10 }] },
    });

    expect(updated.general).toMatchObject({ locale: '', gym_name: 'IronPulse' });
    expect(updated.charges).toEqual({
      admission_fee: '',
      taxes: '',
      discounts: [{ name: 'Student', value: 10 }],
    });
    expect((await service.get()).general).toEqual(updated.general);
  });

  it('normalizes invalid values while retaining extension settings', async () => {
    await service.update({
      general: { locale: 42, custom_flag: true },
      subscriptions: { expiring_days: 0 },
      payments: { provider: '  ' },
      notifications: { email: [] as unknown as Record<string, unknown> },
    });

    const settings = await service.get();
    expect(settings.general).toMatchObject({ locale: null, custom_flag: true });
    expect(settings.subscriptions).toEqual({ expiring_days: 7 });
    expect(settings.payments).toEqual({ provider: 'stripe' });
    expect(settings.notifications).toEqual({ email: { enabled: false } });
  });
});
