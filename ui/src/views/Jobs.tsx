import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Badge, SearchInput, Segmented } from '../components/ui/controls';
import { Empty, Loaded } from '../components/ui/feedback';
import { ViewBar } from '../components/ViewBar';
import { cx, matches, money, useRemembered } from '../lib';
import { useNuiQuery } from '../nui/useNui';
import type { Job } from '../types';

type Kind = 'all' | Job['kind'];

const kinds: { value: Kind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'job', label: 'Jobs' },
  { value: 'faction', label: 'Factions' },
];

export function Jobs() {
  const query = useNuiQuery('getJobs', null);
  const [search, setSearch] = useRemembered('jobs.search', '');
  const [kind, setKind] = useRemembered<Kind>('jobs.kind', 'all');
  const [open, setOpen] = useState<string | null>(null);
  const rows =
    query.status === 'ready'
      ? query.data.filter((job) => (kind === 'all' || job.kind === kind) && matches(search, job.label, job.key, ...job.members.flatMap((member) => [member.name, member.stateId])))
      : [];

  return (
    <>
      <ViewBar title="Jobs and factions" count={rows.length}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search job, key or member" />
        <Segmented label="Kind" value={kind} options={kinds} onChange={setKind} />
      </ViewBar>
      <Loaded query={query}>
        {() =>
          rows.length === 0 ? (
            <Empty title={`Nothing matches "${search}"`} />
          ) : (
            <ul className="scroll-page flex flex-col gap-2">
              {rows.map((job) => (
                <JobRow key={job.key} job={job} open={open === job.key} onToggle={() => setOpen(open === job.key ? null : job.key)} />
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}

function JobRow({ job, open, onToggle }: { job: Job; open: boolean; onToggle: () => void }) {
  const online = job.members.filter((member) => member.online).length;

  return (
    <li className={cx('shrink-0 rounded-xl border bg-card transition-colors', open ? 'border-edge' : 'border-line hover:border-edge')}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex h-12 w-full items-center gap-3 rounded-xl px-4 text-left">
        <ChevronRight className={cx('h-4 w-4 shrink-0 text-mute transition-transform', open && 'rotate-90 text-accent-ink')} aria-hidden />
        <span className="truncate font-medium">{job.label}</span>
        <span className="font-mono text-mute">{job.key}</span>
        {job.kind === 'faction' && <Badge look="accent">Faction</Badge>}
        <span className="ml-auto text-soft">
          <span className="font-mono text-ink">{online}</span> online, <span className="font-mono text-ink">{job.members.length}</span> total
        </span>
      </button>
      {open && (
        <div className="grid animate-enter gap-6 border-t border-line p-4 lg:grid-cols-[2fr_3fr]">
          <section>
            <h2 className="mb-1 font-medium text-soft">Grades</h2>
            <ul>
              {job.grades.map((grade) => (
                <li key={grade.level} className="flex h-9 items-center gap-3 border-b border-line last:border-0">
                  <span className="w-5 font-mono text-mute">{grade.level}</span>
                  <span className="truncate">{grade.name}</span>
                  {grade.boss && <Badge look="accent">Boss</Badge>}
                  {grade.payment > 0 && <span className="ml-auto font-mono text-soft">{money.format(grade.payment)}</span>}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="mb-1 font-medium text-soft">Members</h2>
            {job.members.length === 0 && <p className="py-2 text-mute">Nobody has this job.</p>}
            <ul>
              {[...job.members]
                .sort((a, b) => b.gradeLevel - a.gradeLevel)
                .map((member) => (
                  <li key={member.stateId} className="flex h-9 items-center gap-3 border-b border-line last:border-0">
                    <span className="truncate">{member.name}</span>
                    <span className="font-mono text-mute">{member.stateId}</span>
                    <span className="ml-auto text-soft">{job.grades.find((grade) => grade.level === member.gradeLevel)?.name}</span>
                    <span className="flex w-20 justify-end">
                      {member.onDuty ? (
                        <Badge look="good" dot>
                          On duty
                        </Badge>
                      ) : (
                        <Badge>{member.online ? 'Online' : 'Offline'}</Badge>
                      )}
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        </div>
      )}
    </li>
  );
}
