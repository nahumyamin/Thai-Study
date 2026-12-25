import { useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { describeSaves, describeUncertain, discardSaves, retrySaves, useSaves } from '@/lib/saves.js';
import { useStorageFailing } from '@/lib/storage.js';
import { Button } from '@/components/ui/button';

function Notice({ children, actions }) {
  return (
    <div role="alert" data-save-notice className="border-t-2 border-rose-600 bg-card text-foreground">
      <div className="max-w-[1200px] mx-auto px-5 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="flex gap-2 text-base flex-1 min-w-[15rem]"><CircleAlert className="size-5 mt-1 shrink-0" aria-hidden /><span>{children}</span></p>
        <div className="flex gap-2">{actions}</div>
      </div>
    </div>
  );
}

// Says what could not be saved, for as long as that is true.
export default function SaveNotices() {
  const { user } = useAuth();
  const { failed, uncertain, others, othersUncertain } = useSaves(user?.id);
  const failure = useStorageFailing();
  const [dismissed, setDismissed] = useState(0); // the failure that was dismissed; a later one shows again

  return (
    <>
      {failed.length > 0 && (
        <Notice actions={<>
          <Button className="min-h-11" onClick={() => retrySaves(user.id)}>Try again</Button>
          <Button variant="ghost" className="min-h-11" onClick={() => discardSaves(failed)}>Stop trying</Button>
        </>}>
          Not confirmed as saved to your account: {describeSaves(failed)}. Keep this page open and try again; a retry from here won’t count it twice. If you stop trying, a request that was already sent may still go through.
        </Notice>
      )}
      {others.length > 0 && (
        <Notice actions={<Button variant="ghost" className="min-h-11" onClick={() => discardSaves(others)}>Stop trying</Button>}>
          The account you were using before has work that isn’t confirmed as saved: {describeSaves(others)}. Keep this page open and log back in to that account to save it. If you stop trying, a request that was already sent may still go through to that account.
        </Notice>
      )}
      {uncertain.length > 0 && (
        <Notice actions={<Button variant="ghost" className="min-h-11" onClick={() => discardSaves(uncertain)}>Dismiss</Button>}>
          We can’t tell whether your account includes {describeUncertain(uncertain)}. The connection dropped while saving, and what’s there now could be this or something from another tab or device. We won’t send it again from here.
        </Notice>
      )}
      {othersUncertain.length > 0 && (
        <Notice actions={<Button variant="ghost" className="min-h-11" onClick={() => discardSaves(othersUncertain)}>Dismiss</Button>}>
          We can’t tell whether the account used here before includes {describeUncertain(othersUncertain)}. The connection dropped while saving, and what’s there now could be this or something from another tab or device. We won’t send it again from here, and it won’t be added to any other account.
        </Notice>
      )}
      {failure > 0 && failure !== dismissed && (
        <Notice actions={<Button variant="ghost" className="min-h-11" onClick={() => setDismissed(failure)}>Dismiss</Button>}>
          This browser isn’t saving changes, because its storage is full or blocked. Lists, notebook entries and settings work for now, but will be lost when you close or reload this page.
        </Notice>
      )}
    </>
  );
}

// Stays on pages whose content lives only in the browser
export function StorageNote() {
  if (!useStorageFailing()) return null;
  return (
    <p className="flex gap-2 rounded-md border-l-4 border-rose-600 bg-muted p-3 mb-6 text-base">
      <CircleAlert className="size-5 mt-1 shrink-0" aria-hidden />
      Changes here can’t be saved: this browser’s storage is full or blocked. They will be lost when you close or reload the page.
    </p>
  );
}
