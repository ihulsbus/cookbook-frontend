/** For example "1 recipe found", for screen readers. */
export function countText(count: number, name: string): string {
  return `${count || 'No'} ${name}${count === 1 ? '' : 's'} found`;
}
