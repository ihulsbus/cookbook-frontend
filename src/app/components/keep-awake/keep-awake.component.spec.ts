import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { KeepAwakeComponent } from './keep-awake.component';

describe('KeepAwakeComponent', () => {
  const request = vi.fn<() => Promise<WakeLockSentinel>>();
  const messages = { add: vi.fn() };
  let hidden = false;
  let fixture: ComponentFixture<KeepAwakeComponent>;

  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    hidden = false;
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
    request.mockImplementation(() => Promise.resolve(newLock()));
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'wakeLock');
    vi.restoreAllMocks();
    localStorage.clear();
  });

  function newLock() {
    const lock = { released: false, release: vi.fn(() => Promise.resolve(void (lock.released = true))) };
    return lock as typeof lock & WakeLockSentinel;
  }

  /** A request that the test answers itself. */
  function pendingRequest() {
    let resolve!: (lock: WakeLockSentinel) => void;
    let reject!: (error: DOMException) => void;
    const promise = new Promise<WakeLockSentinel>((...answers) => ([resolve, reject] = answers));
    request.mockReturnValueOnce(promise);
    return { promise, resolve, reject };
  }

  async function open(stored?: string): Promise<void> {
    if (stored) {
      localStorage.setItem('keep-awake', stored);
    }
    TestBed.configureTestingModule({ providers: [{ provide: MessageService, useValue: messages }] });
    fixture = TestBed.createComponent(KeepAwakeComponent);
    await settle();
  }

  async function settle(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();
  }

  const toggle = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[role=switch]');

  async function click(element: HTMLElement | null): Promise<void> {
    element?.click();
    await settle();
  }

  async function setHidden(value: boolean): Promise<void> {
    hidden = value;
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
  }

  it('is off by default', async () => {
    await open();
    expect(toggle()?.checked).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('keeps the screen on until it is turned off, and remembers both', async () => {
    const lock = newLock();
    request.mockResolvedValueOnce(lock);
    await open();
    await click(toggle());
    expect(request).toHaveBeenCalledExactlyOnceWith('screen');
    expect(localStorage.getItem('keep-awake')).toBe('true');

    await click(toggle());
    expect(lock.released).toBe(true);
    expect(localStorage.getItem('keep-awake')).toBe('false');
  });

  it('starts with the choice from an earlier visit, and lets go when the user leaves', async () => {
    const lock = newLock();
    request.mockResolvedValueOnce(lock);
    await open('true');
    expect(toggle()?.checked).toBe(true);
    expect(request).toHaveBeenCalledOnce();
    fixture.destroy();
    expect(lock.released).toBe(true);
  });

  it('asks again when the page is visible again', async () => {
    const lock = newLock();
    request.mockResolvedValueOnce(lock);
    await open('true');
    lock.released = true; // by the browser
    await setHidden(true);
    expect(request).toHaveBeenCalledTimes(1);
    await setHidden(false);
    expect(request).toHaveBeenCalledTimes(2);
    await setHidden(false);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it.each(['leaves', 'turns it off'])('lets go when the browser answers after the user %s', async action => {
    const { promise, resolve } = pendingRequest();
    await open('true');
    if (action === 'leaves') {
      fixture.destroy();
    } else {
      toggle()?.click();
    }
    const lock = newLock();
    resolve(lock);
    await promise;
    await new Promise(done => setTimeout(done));
    expect(lock.released).toBe(true);
  });

  it('asks again when the page was hidden during the request', async () => {
    const { reject } = pendingRequest();
    await open();
    await click(toggle());
    await setHidden(true);
    await setHidden(false);
    reject(new DOMException('Document is hidden', 'InvalidStateError'));
    await settle();
    expect(request).toHaveBeenCalledTimes(2);
    expect(toggle()?.checked).toBe(true);
    expect(messages.add).not.toHaveBeenCalled();
  });

  it('turns off when the browser refuses, but tries again on the next recipe', async () => {
    request.mockRejectedValue(new DOMException('Low battery', 'NotAllowedError'));
    await open();
    await click(toggle());
    expect(toggle()?.checked).toBe(false);
    expect(messages.add).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ detail: "Your device doesn't allow keeping the screen on right now." }));
    expect(localStorage.getItem('keep-awake')).toBe('true');
  });

  // Safari only allows it after the user has touched the page, which is not the case after a reload.
  it('waits for the first tap when the browser refuses before that', async () => {
    request.mockRejectedValueOnce(new DOMException('Permission was denied', 'NotAllowedError'));
    await open('true');
    expect(toggle()?.checked).toBe(true);
    expect(messages.add).not.toHaveBeenCalled();

    await click(document.body);
    expect(request).toHaveBeenCalledTimes(2);
    await click(document.body);
    expect(request).toHaveBeenCalledTimes(2);
    expect(toggle()?.checked).toBe(true);
  });

  it('turns off when the browser still refuses after the first tap', async () => {
    request.mockRejectedValue(new DOMException('Low battery', 'NotAllowedError'));
    await open('true');
    await click(document.body);
    expect(toggle()?.checked).toBe(false);
    expect(messages.add).toHaveBeenCalledOnce();
  });

  it('is hidden when the browser does not support it', async () => {
    Reflect.deleteProperty(navigator, 'wakeLock');
    await open('true');
    expect(toggle()).toBeNull();
  });
});
