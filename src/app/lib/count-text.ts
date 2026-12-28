/** For example "1 recipe found". */
export function countText(count: number, name: string, what = 'found'): string {
  return `${count || 'No'} ${name}${count === 1 ? '' : 's'} ${what}`;
}
