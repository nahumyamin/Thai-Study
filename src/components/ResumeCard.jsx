import { Button } from '@/components/ui/button';

// Offered on a setup screen when an unfinished round was saved.
export default function ResumeCard({ round, unit = 'question', onResume, onDiscard }) {
  if (!round) return null;
  return (
    <div className="rounded-lg border-2 border-primary bg-accent p-4 mb-6 flex flex-wrap items-center gap-3">
      <p className="flex-1 min-w-[12rem] text-sm text-foreground">
        <strong className="block font-semibold">Unfinished round</strong>
        You were on {unit} {round.idx + 1} of {round.questions.length}.
      </p>
      <Button variant="outline" onClick={onDiscard}>Discard</Button>
      <Button onClick={onResume}>Resume</Button>
    </div>
  );
}
