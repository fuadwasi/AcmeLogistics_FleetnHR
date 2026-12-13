import { navFor } from './navigation';

describe('navigation', () => {
  it('gives a guest no links', () => {
    expect(navFor(null)).toEqual([]);
  });

  it('limits a fleet manager to fleet areas', () => {
    const paths = navFor('fleet_manager').map((item) => item.path);
    expect(paths).toContain('/vehicles');
    expect(paths).toContain('/dispatch');
    expect(paths).not.toContain('/users');
    expect(paths).not.toContain('/rules');
    expect(paths).not.toContain('/tenants');
  });

  it('limits an HR officer to letter areas', () => {
    const paths = navFor('hr_officer').map((item) => item.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        '/dashboard',
        '/drivers',
        '/documents',
        '/rules',
        '/dry-run',
        '/letters',
      ]),
    );
    expect(paths).not.toContain('/vehicles');
    expect(paths).not.toContain('/users');
  });

  it('gives a company administrator users and audit but not dispatch', () => {
    const paths = navFor('company_admin').map((item) => item.path);
    expect(paths).toContain('/users');
    expect(paths).toContain('/audit');
    expect(paths).not.toContain('/dispatch');
    expect(paths).not.toContain('/rules');
  });

  it('gives a platform administrator every area', () => {
    const paths = navFor('platform_admin').map((item) => item.path);
    expect(paths).toContain('/tenants');
    expect(paths).toContain('/users');
    expect(paths).toContain('/rules');
  });

  it('gives a driver no console links', () => {
    expect(navFor('driver')).toEqual([]);
  });
});
