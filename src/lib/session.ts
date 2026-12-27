import { del, get, set } from "idb-keyval";
import type { EditableCue } from "./subtitle/edit";
import { MAX_SAVED_MEDIA_BYTES } from "./limits";

export type Session = { fileName: string; language: string; cues: EditableCue[] };

const SESSION = "ruang-convert:session";
const MEDIA = "ruang-convert:media";

// Saving is a convenience: a full or blocked storage must never break the app.
const ignore = () => {};

export const saveSession = (session: Session) => set(SESSION, session).catch(ignore);

export const saveMedia = (file: File) =>
  (file.size <= MAX_SAVED_MEDIA_BYTES ? set(MEDIA, file) : del(MEDIA)).catch(ignore);

export async function loadSession(): Promise<(Session & { file: File | null }) | null> {
  try {
    const session = await get<Session>(SESSION);
    if (!session?.cues.length) return null;
    const file = await get<File>(MEDIA);
    return { ...session, file: file && file.name === session.fileName ? file : null };
  } catch {
    return null;
  }
}

export const clearSession = () => Promise.all([del(SESSION), del(MEDIA)]).catch(ignore);
