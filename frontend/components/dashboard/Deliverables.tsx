'use client';
import Card from '@/components/ui/Card';
import api from '@/lib/api';
export type Deliverable = {
  id: string;
  title: string;
  document_text: string;
  evidence: string | null;
  due_at: string;
  completed_at: string | null;
};
function download(item: Deliverable) {
  const url = URL.createObjectURL(
    new Blob([item.document_text], { type: 'text/markdown;charset=utf-8' })
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = item.title + '.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Deliverables({
  rows,
  group,
  archived,
  busy,
  act,
}: {
  rows: Deliverable[];
  group: string;
  archived: boolean;
  busy: boolean;
  act: (fn: () => Promise<unknown>, message: string) => void;
}) {
  if (!rows.length) return null;
  return (
    <Card>
      <h2 className="font-semibold">Milestones and project documents</h2>
      {rows.map((row) => (
        <details key={row.id} className="mt-3 border-t pt-3">
          <summary className="cursor-pointer">
            {row.title} ·{' '}
            {row.completed_at ? 'Complete' : new Date(row.due_at) < new Date() ? 'Overdue' : 'Upcoming'}
          </summary>
          <p className="my-2 text-sm">Due {new Date(row.due_at).toLocaleDateString()}</p>
          <pre className="whitespace-pre-wrap rounded bg-slate-50 p-4 font-sans text-sm">
            {row.document_text}
          </pre>
          <button onClick={() => download(row)} className="my-2 text-sm underline">
            Download document
          </button>
          {row.evidence && <p className="text-sm">Completion evidence · {row.evidence}</p>}
          {!row.completed_at && !archived && (
            <form
              className="mt-2 grid gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const evidence = new FormData(e.currentTarget).get('evidence');
                act(
                  () => api.put('/groups/' + group + '/milestones/' + row.id, { evidence }),
                  'Milestone completed.'
                );
              }}
            >
              <label>
                Completion evidence
                <textarea
                  name="evidence"
                  minLength={10}
                  maxLength={2000}
                  required
                  className="block w-full rounded border p-2"
                />
              </label>
              <button
                disabled={busy}
                className="justify-self-start rounded bg-slate-900 px-3 py-2 text-sm text-white"
              >
                Complete milestone
              </button>
            </form>
          )}
        </details>
      ))}
    </Card>
  );
}
