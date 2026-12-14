export type Unsubscribe = () => void;

export interface TypedEvent {
  readonly type: string;
}

/** Carries events from whoever announces them to whoever listens. */
export interface EventBus<E extends TypedEvent> {
  publish(event: E): void;
  subscribe(listener: (event: E) => void): Unsubscribe;
}

/** Listens for one type of event only. */
export function onEvent<E extends TypedEvent, T extends E["type"]>(
  bus: EventBus<E>,
  type: T,
  listener: (event: Extract<E, { type: T }>) => void,
): Unsubscribe {
  return bus.subscribe((event) => {
    if (event.type === type) listener(event as Extract<E, { type: T }>);
  });
}
