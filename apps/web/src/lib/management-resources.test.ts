import { describe, expect, it } from 'vitest';
import { getManagementResource, managementResources } from './management-resources';

describe('management resource configuration', () => {
  it('exposes a UI entry for each API-backed management area', () => {
    expect(Object.keys(managementResources)).toEqual(
      expect.arrayContaining([
        'users',
        'subscriptions',
        'invoices',
        'enquiries',
        'follow-ups',
        'expenses',
        'attendance',
        'staff-attendance',
        'staff-leaves',
        'staff-activities',
        'communication-templates',
        'communication-deliveries',
        'roles',
        'permissions',
        'settings',
      ])
    );
  });

  it('keeps read-only records from exposing create forms', () => {
    for (const resource of Object.values(managementResources).filter(item => item.readOnly)) {
      expect(resource.fields).toHaveLength(0);
      expect(resource.noDelete).toBe(true);
    }
  });

  it('allows lookup by a path slug and safely handles missing paths', () => {
    expect(getManagementResource('staff-leaves')?.endpoint).toBe('/v1/staff/leaves');
    expect(getManagementResource(['invoices'])?.slug).toBe('invoices');
    expect(getManagementResource(undefined)).toBeUndefined();
  });

  it('does not offer editable invoice subscription fees after creation', () => {
    const fee = managementResources.invoices.fields.find(
      field => field.name === 'subscription_fee'
    );
    expect(fee).toBeUndefined();
    expect(
      managementResources.invoices.fields.find(field => field.name === 'subscription_id')
        ?.createOnly
    ).toBe(true);
  });
});
