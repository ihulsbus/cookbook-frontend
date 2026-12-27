/** A button in a toast. Pass it as the `data` of a message; CookbookComponent draws it. */
export interface ToastAction {
  label: string;
  run: () => void;
}
