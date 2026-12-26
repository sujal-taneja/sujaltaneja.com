// The share cards in public/og, one per project and note, named after its page. One without a card of its own gets the
// card with the name and the cat.
import { existsSync } from 'node:fs';

export const shareCard = (id: string) => (existsSync(`public/og/${id}.jpg`) ? `/og/${id}.jpg` : undefined);
