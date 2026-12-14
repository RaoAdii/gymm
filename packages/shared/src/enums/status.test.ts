import { describe, it, expect } from 'vitest';
import { Status, StatusLabels, StatusColors } from './status';

describe('Status enum', () => {
  it('should have correct values', () => {
    expect(Status.ACTIVE).toBe('active');
    expect(Status.INACTIVE).toBe('inactive');
    expect(Status.ARCHIVED).toBe('archived');
  });

  it('should have labels for all statuses', () => {
    expect(StatusLabels[Status.ACTIVE]).toBe('Active');
    expect(StatusLabels[Status.INACTIVE]).toBe('Inactive');
    expect(StatusLabels[Status.ARCHIVED]).toBe('Archived');
  });

  it('should have colors for all statuses', () => {
    expect(StatusColors[Status.ACTIVE]).toBe('green');
    expect(StatusColors[Status.INACTIVE]).toBe('gray');
    expect(StatusColors[Status.ARCHIVED]).toBe('orange');
  });
});
