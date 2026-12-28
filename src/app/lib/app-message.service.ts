import { Injectable } from '@angular/core';
import { MessageService, ToastMessageOptions } from 'primeng/api';

/** Shows messages for a moment, but keeps errors until the user closes them or tries again. */
@Injectable()
export class AppMessageService extends MessageService {
  override add(message: ToastMessageOptions): void {
    super.add({ sticky: message.severity === 'error', ...message });
  }
}
