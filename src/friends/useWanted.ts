import { useCallback, useMemo } from 'react';
import type { Release } from '../data/wishlist';
import { useFriends } from './FriendsContext';
import { wantedBy, type Wanter } from './wanted';

/**
 * Asks which friends want a release, from the lists this device already holds. Nothing is fetched:
 * a list is as new as the last time it was opened.
 */
export function useWanted(): (release: Release) => Wanter[] {
  const { friends, lists } = useFriends();
  const people = useMemo(
    () => friends.map((friend) => ({ friend, list: lists[friend.id]?.cached?.list })),
    [friends, lists],
  );
  return useCallback((release: Release) => (people.some((p) => p.list) ? wantedBy(people, release) : []), [people]);
}
