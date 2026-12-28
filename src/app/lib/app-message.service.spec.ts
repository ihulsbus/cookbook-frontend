import { AppMessageService } from './app-message.service';

it('keeps errors until they are closed, but not other messages', () => {
  const service = new AppMessageService();
  const shown: unknown[] = [];
  service.messageObserver.subscribe(message => shown.push(message));

  service.add({ severity: 'error', summary: 'Not saved' });
  service.add({ severity: 'success', summary: 'Saved' });

  expect(shown).toEqual([
    { severity: 'error', summary: 'Not saved', sticky: true },
    { severity: 'success', summary: 'Saved', sticky: false },
  ]);
});
