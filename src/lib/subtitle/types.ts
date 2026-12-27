/** Raw output of the speech model (a word or a sentence-sized segment). Times in seconds. */
export type Segment = { text: string; start: number; end: number };

/** One subtitle block. Times in seconds, `text` may contain "\n". */
export type Cue = { start: number; end: number; text: string };
