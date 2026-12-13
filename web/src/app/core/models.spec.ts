import { describeError } from './models';

describe('describeError', () => {
  it('returns the problem detail', () => {
    expect(
      describeError({ status: 409, error: { detail: 'The registration is not valid in Dhaka.' } }),
    ).toBe('The registration is not valid in Dhaka.');
  });

  it('flattens a validation field map', () => {
    expect(
      describeError({
        status: 422,
        error: { errors: { expiryDate: ['Expiry must be after the issue date.'] } },
      }),
    ).toBe('expiryDate: Expiry must be after the issue date.');
  });

  it('explains a forbidden role', () => {
    expect(describeError({ status: 403 })).toBe('Your role does not allow this action.');
  });

  it('explains an unreachable API', () => {
    expect(describeError({ status: 0 })).toBe(
      'The API is not reachable. Check the network and try again.',
    );
  });
});
