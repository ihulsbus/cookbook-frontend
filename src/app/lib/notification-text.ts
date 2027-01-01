import { NotificationItem } from './api-client';

export interface NotificationText {
  text: string;
  /** Where to read more. Missing when there is nothing to open any more. */
  link?: string;
  fragment?: string;
}

type Describe = (notification: NotificationItem, actor: string) => NotificationText;

/** One entry for each type of notification. */
const TEXTS = new Map<string, Describe>([
  ['recipe_shared', ({ data, recipe_name }, actor) =>
    recipe_name === null
      ? { text: 'This recipe is no longer available.' }
      : { text: `${actor} shared ${recipe_name} with ${data.household_name || 'you'}`, link: `/app/recipes/${data.recipe_id}` },
  ],
  ['household_joined', ({ data }, actor) => ({
    text: `${actor} added you to ${data.household_name}`,
    link: '/app/profile',
    fragment: `household-${data.household_id}`,
  })],
]);

/** What to show for a notification, or undefined for a type that this version of the app does not know. */
export function notificationText(notification: NotificationItem): NotificationText | undefined {
  return TEXTS.get(notification.type)?.(notification, notification.actor_name || 'Someone');
}
