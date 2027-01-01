import { NotificationItem } from './api-client';
import { notificationText } from './notification-text';

describe('notificationText', () => {
  const shared: NotificationItem = {
    id: 'n1', type: 'recipe_shared', data: { recipe_id: 'r1' }, created_at: '', read_at: null, recipe_name: 'Rendang', actor_name: 'Ian',
  };

  it('says who shared which recipe with whom', () => {
    expect(notificationText(shared)).toEqual({ text: 'Ian shared Rendang with you', link: '/app/recipes/r1' });
    expect(notificationText({ ...shared, data: { recipe_id: 'r1', household_name: 'Home' } })?.text).toBe('Ian shared Rendang with Home');
    expect(notificationText({ ...shared, actor_name: '' })?.text).toBe('Someone shared Rendang with you');
  });

  it('does not name or open a recipe that is gone', () => {
    expect(notificationText({ ...shared, recipe_name: null })).toEqual({ text: 'This recipe is no longer available.' });
  });

  it('opens the household someone was added to', () => {
    const joined = { ...shared, type: 'household_joined', data: { household_id: 'h1', household_name: 'Home' }, recipe_name: null };
    expect(notificationText(joined)).toEqual({ text: 'Ian added you to Home', link: '/app/profile', fragment: 'household-h1' });
  });

  it('skips types it does not know', () => {
    expect(notificationText({ ...shared, type: 'toString' })).toBeUndefined();
    expect(notificationText({ ...shared, type: 'from_the_future' })).toBeUndefined();
  });
});
