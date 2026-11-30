import { useState } from 'react';
import { cleanName } from '../../friends/payload';
import type { Friend } from '../../friends/store';
import { Sheet } from '../Sheet';

/** Changes what a friend is called. Only you see the name. */
export function RenameSheet({ friend, onSave, onClose }: { friend: Friend; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(friend.name);
  return (
    <Sheet
      title="Rename"
      confirmLabel="Save"
      confirmDisabled={!cleanName(name)}
      changed={name !== friend.name}
      onSubmit={() => cleanName(name) && onSave(name)}
      onClose={onClose}
    >
      <fieldset>
        <legend className="sr-only">Name</legend>
        <label className="field">
          <span>Name</span>
          <input value={name} maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        </label>
      </fieldset>
      <p className="footnote">Only you see this name.</p>
    </Sheet>
  );
}
