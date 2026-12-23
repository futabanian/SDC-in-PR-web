import { useCallback, useEffect, useState } from 'react';
import { slugOf, type Team } from '../lib/teams';

const PREFIX = '#teams-';
/** URL が #teams… でなければ undefined、#teams だけなら null */
function keyFromHash() {
  const { hash } = window.location;
  if (hash.startsWith(PREFIX)) return decodeURIComponent(hash.slice(PREFIX.length));
  return hash === '#teams' ? null : undefined;
}

export type Roster = {
  /** 読み込み中は null */
  teams: Team[] | null;
  /** 開いているチーム。null なら一覧 */
  open: number | null;
  setOpen: (index: number | null) => void;
  /** 開いたまま隣のチームへ。端まで行ったら反対の端へ */
  move: (d: 1 | -1) => void;
};

/** チームのデータと、いま開いているチーム。URL の #teams-<id> と同期する */
export function useRoster(): Roster {
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [key, setKey] = useState(() => keyFromHash() ?? null);

  useEffect(() => {
    fetch('/teams.json')
      .then((r) => (r.ok ? r.json() : { teams: [] }))
      .then((d: { teams: Team[] }) => setTeams(d.teams))
      .catch(() => setTeams([]));
  }, []);

  useEffect(() => {
    const onHash = () => {
      const next = keyFromHash();
      if (next !== undefined) setKey(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const found = teams && key ? teams.findIndex((t) => slugOf(t) === key) : -1;
  const open = found >= 0 ? found : null;

  const setOpen = useCallback(
    (index: number | null) => {
      const next = index === null || !teams ? null : slugOf(teams[index]);
      setKey(next);
      history.replaceState(null, '', next ? PREFIX + encodeURIComponent(next) : '#teams');
    },
    [teams],
  );
  const move = useCallback(
    (d: 1 | -1) => {
      if (teams && open !== null) setOpen((open + d + teams.length) % teams.length);
    },
    [teams, open, setOpen],
  );

  return { teams, open, setOpen, move };
}
