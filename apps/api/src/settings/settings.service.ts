import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export type SettingsData = Record<string, unknown>;

const SECTION_KEYS = [
  'general',
  'invoice',
  'member',
  'charges',
  'expenses',
  'subscriptions',
  'payments',
  'notifications',
] as const;

const DEFAULTS: SettingsData = {
  general: {
    locale: '',
    gym_logo: [],
    currency: '',
    gym_name: '',
    financial_year_start: '',
    financial_year_end: '',
    gym_email: '',
    gym_contact: '',
    address: '',
    country: '',
    state: '',
    city: '',
    zip: '',
  },
  invoice: { prefix: '', last_number: '', name_type: '' },
  member: { prefix: '', last_number: '' },
  charges: { admission_fee: '', taxes: '', discounts: [] },
  expenses: { categories: [] },
  subscriptions: { expiring_days: 7 },
  payments: { provider: 'stripe' },
  notifications: { email: { enabled: false } },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function mergeRecursive(
  existing: Record<string, unknown>,
  update: Record<string, unknown>
): Record<string, unknown> {
  const result = { ...existing };
  for (const [key, value] of Object.entries(update)) {
    const previous = result[key];
    if (isRecord(previous) && isRecord(value)) {
      result[key] = mergeRecursive(previous, value);
    } else if (Array.isArray(previous) && Array.isArray(value)) {
      const merged = [...previous];
      value.forEach((item, index) => {
        const oldItem = merged[index];
        merged[index] = isRecord(oldItem) && isRecord(item) ? mergeRecursive(oldItem, item) : item;
      });
      result[key] = merged;
    } else {
      result[key] = value;
    }
  }
  return result;
}

@Injectable()
export class SettingsService {
  private readonly filePath = resolve(
    process.cwd(),
    process.env.SETTINGS_FILE_PATH ?? 'storage/app/settings.json'
  );

  async get(): Promise<SettingsData> {
    let contents: string;
    try {
      contents = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new InternalServerErrorException('Unable to read application settings');
      }
      return this.initialize();
    }

    try {
      const parsed: unknown = JSON.parse(contents);
      return this.normalize(isRecord(parsed) ? parsed : {});
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new InternalServerErrorException('Application settings file contains invalid JSON');
      }
      throw error;
    }
  }

  async update(update: SettingsData): Promise<SettingsData> {
    const settings = this.normalize(mergeRecursive(await this.get(), update));
    const temporaryPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    await mkdir(dirname(this.filePath), { recursive: true });
    try {
      await writeFile(temporaryPath, `${JSON.stringify(settings, null, 2)}\n`, 'utf8');
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true });
      throw new InternalServerErrorException('Unable to persist application settings', {
        cause: error,
      });
    }
    return settings;
  }

  private async initialize(): Promise<SettingsData> {
    const settings = this.normalize({});
    await mkdir(dirname(this.filePath), { recursive: true });
    try {
      await writeFile(this.filePath, `${JSON.stringify(settings, null, 2)}\n`, {
        encoding: 'utf8',
        flag: 'wx',
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
        throw new InternalServerErrorException('Unable to initialize application settings', {
          cause: error,
        });
      }
    }
    return this.get();
  }

  private normalize(input: SettingsData): SettingsData {
    const settings = mergeRecursive(DEFAULTS, input);
    for (const key of SECTION_KEYS) {
      if (!isRecord(settings[key])) {
        settings[key] = {};
      }
    }

    const general = settings.general as Record<string, unknown>;
    if (
      !Object.prototype.hasOwnProperty.call(general, 'locale') ||
      (general.locale !== null && typeof general.locale !== 'string')
    ) {
      general.locale = null;
    }

    const charges = settings.charges as Record<string, unknown>;
    if (!Array.isArray(charges.discounts)) charges.discounts = [];
    const expenses = settings.expenses as Record<string, unknown>;
    if (!Array.isArray(expenses.categories)) expenses.categories = [];
    const subscriptions = settings.subscriptions as Record<string, unknown>;
    const expiringDays = subscriptions.expiring_days;
    const numericExpiringDays =
      typeof expiringDays === 'number'
        ? expiringDays
        : typeof expiringDays === 'string' && expiringDays.trim() !== ''
          ? Number(expiringDays)
          : Number.NaN;
    subscriptions.expiring_days =
      Number.isFinite(numericExpiringDays) && numericExpiringDays >= 1
        ? Math.trunc(numericExpiringDays)
        : 7;

    const notifications = settings.notifications as Record<string, unknown>;
    if (!isRecord(notifications.email)) notifications.email = {};
    const email = notifications.email as Record<string, unknown>;
    if (!Object.prototype.hasOwnProperty.call(email, 'enabled')) email.enabled = false;

    const payments = settings.payments as Record<string, unknown>;
    if (typeof payments.provider !== 'string' || payments.provider.trim() === '') {
      payments.provider = 'stripe';
    }
    return settings;
  }
}
