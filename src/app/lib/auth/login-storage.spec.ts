import { LoginStorage } from './login-storage';

describe('LoginStorage', () => {
  const storage = new LoginStorage();
  const login = { authzData: 'token', userData: { sub: 'me' } };

  beforeEach(() => storage.clear());
  afterAll(() => storage.clear());

  it('shares the login, but not what this tab is in the middle of', () => {
    storage.write('id', JSON.stringify({ ...login, codeVerifier: 'secret' }));
    expect(JSON.parse(localStorage.getItem('id')!)).toEqual(login);
    expect(JSON.parse(sessionStorage.getItem('id')!)).toEqual({ codeVerifier: 'secret' });
    expect(JSON.parse(storage.read('id')!)).toEqual({ ...login, codeVerifier: 'secret' });
  });

  it('finds the login of another tab', () => {
    expect(storage.read('id')).toBeNull();
    localStorage.setItem('id', JSON.stringify(login));
    expect(JSON.parse(storage.read('id')!)).toEqual(login);
  });

  it('does not write back a login that it only read', () => {
    storage.write('id', JSON.stringify(login));
    const write = vi.spyOn(Storage.prototype, 'setItem');
    storage.write('id', JSON.stringify({ ...(JSON.parse(storage.read('id')!) as object), codeVerifier: 'secret' }));
    expect(write).toHaveBeenCalledExactlyOnceWith('id', '{"codeVerifier":"secret"}');
    write.mockRestore();
  });

  it('forgets everything', () => {
    storage.write('id', 'null');
    storage.remove('id');
    expect(storage.read('id')).toBeNull();
  });
});
