/** Who is playing. Each player is an animal face with a colored ring and has a save of their own. */
export interface Player {
  id: string;
  /** A friend's id from data/towers.json; its picture is the face. */
  animal: string;
  /** Ring color, '#rrggbb'. */
  color: string;
}

export interface Profiles {
  players: Player[];
  /** The id of the player whose save is in use. */
  current: string;
}

export const MAX_PLAYERS = 4;

/** Faces and rings handed out in order: player 1 is the squirrel, player 2 the bee, then penguin and bear. */
export const PLAYER_LOOKS: readonly { animal: string; color: string }[] = [
  { animal: 'acorn_squirrel', color: '#e53935' },
  { animal: 'honey_bee', color: '#fbc02d' },
  { animal: 'snowball_penguin', color: '#1e88e5' },
  { animal: 'thunderclap_bear', color: '#43a047' },
];

/** The first player keeps the old single save under its old key, so nothing existing moves or is lost. */
export const FIRST_PLAYER_ID = 'p1';

export function playerId(n: number): string {
  return `p${n}`;
}

/** The storage key of a player's save. Player 1 is the original 'save'. */
export function saveKeyFor(id: string): string {
  return id === FIRST_PLAYER_ID ? 'save' : `save.${id}`;
}

export const PROFILES_KEY = 'profiles';

function playerAt(n: number): Player {
  const look = PLAYER_LOOKS[n - 1] ?? PLAYER_LOOKS[0]!;
  return { id: playerId(n), ...look };
}

/** Two players to start: the existing save becomes player 1 and player 2 is an empty slot. */
export function defaultProfiles(): Profiles {
  return { players: [playerAt(1), playerAt(2)], current: FIRST_PLAYER_ID };
}

/** Read the stored player list. Anything missing or broken gives the defaults; player 1 is always there. */
export function profilesFrom(raw: unknown): Profiles {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return defaultProfiles();
  const source = raw as Record<string, unknown>;
  const list = Array.isArray(source.players) ? (source.players as unknown[]) : [];
  const players: Player[] = [];
  for (const entry of list) {
    if (typeof entry !== 'object' || entry === null) continue;
    const item = entry as Record<string, unknown>;
    const id = item.id;
    if (typeof id !== 'string' || !/^p[1-4]$/.test(id) || players.some((p) => p.id === id)) continue;
    const fallback = playerAt(Number(id.slice(1)));
    players.push({
      id,
      animal: typeof item.animal === 'string' && PLAYER_LOOKS.some((l) => l.animal === item.animal) ? item.animal : fallback.animal,
      color: typeof item.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.color) ? item.color : fallback.color,
    });
  }
  if (!players.some((p) => p.id === FIRST_PLAYER_ID)) players.unshift(playerAt(1));
  players.sort((a, b) => a.id.localeCompare(b.id));
  const current = typeof source.current === 'string' && players.some((p) => p.id === source.current) ? source.current : FIRST_PLAYER_ID;
  return { players: players.slice(0, MAX_PLAYERS), current };
}

export function canAddPlayer(profiles: Profiles): boolean {
  return profiles.players.length < MAX_PLAYERS;
}

/** Add the next free player (up to 4). Returns the same list when full. */
export function addPlayer(profiles: Profiles): Profiles {
  if (!canAddPlayer(profiles)) return profiles;
  for (let n = 1; n <= MAX_PLAYERS; n++) {
    if (!profiles.players.some((p) => p.id === playerId(n))) {
      const players = [...profiles.players, playerAt(n)].sort((a, b) => a.id.localeCompare(b.id));
      return { ...profiles, players };
    }
  }
  return profiles;
}

/** Make a player current. An unknown id changes nothing. */
export function switchPlayer(profiles: Profiles, id: string): Profiles {
  return profiles.players.some((p) => p.id === id) ? { ...profiles, current: id } : profiles;
}

export function currentPlayer(profiles: Profiles): Player {
  return profiles.players.find((p) => p.id === profiles.current) ?? profiles.players[0]!;
}
