/**
 * How a haiku becomes the client's work, and back. The client saves a piece of work: a title and a file. A haiku's file
 * is its text, and its title is its first line. Like `main.ts`, this sits outside the folders, and so may use the pad's
 * types and the client's together.
 */

import type {Work} from '@viboko/solid-accord-browser';
import type {Haiku} from './ui/pad.ts';

const titleOf = (text: string): string => text.split('\n').map(line => line.trim()).find(Boolean) ?? 'Untitled';

/** The haiku as the client's work: its text as a plain text file, titled with its first line that has words. */
export const toWork = ({text}: Haiku): Work => ({title: titleOf(text), data: new Blob([text], {type: 'text/plain'})});

/** The haiku the client read back, or null when there was nothing saved. */
export const toHaiku = async (work: Work | null): Promise<Haiku | null> => work && {text: await work.data.text()};

/** Whether the pad holds a haiku at all: an empty pad is none. */
export const isEmpty = ({text}: Haiku): boolean => !text.trim();
