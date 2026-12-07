/**
 * The demo's narration, line by line. Each line is read out by the voice and shown, word for word, as a subtitle.
 * The text-to-speech model takes its intonation from punctuation and sentence shape, so the lines read best as
 * varied, conversational sentences, written the way they should be said.
 */
export const captions: Record<string, string> = {
    intro: 'Let\'s demo how Haiku Pad saves a haiku to a Solid Pod.',
    signUp: 'Here\'s a brand new Solid server, running locally. First, let\'s sign up for an account.',
    createPod: 'Now we create a Pod, and call it my-pod.',
    webId: 'The Pod comes with a Web ID. That\'s our identity on the Solid web.',
    pad: 'Over to Haiku Pad! It\'s a tiny editor for writing haiku, and it saves to Solid.',
    write: 'Let\'s write one. The counts under each word help with the syllables: five, then seven, then five.',
    save: 'To begin with, Haiku Pad saves in the browser. Let\'s connect our Pod instead.',
    enterWebId: 'All it needs is our Web ID, so it knows where to log us in.',
    authoriseApp: 'The Solid server checks with us: is Haiku Pad allowed to save here?',
    authoriseAnswer: 'Yes, it is.',
    saved: 'And it\'s saved, straight to the Pod. We\'re back on the pad, right where we left off.',
    fileManager: 'The important thing is that now the haiku isn\'t locked inside Haiku Pad. Any Solid app can ' +
        'reach it. Let\'s try a file manager.',
    authoriseFileManager: 'Same Web ID, same Pod. Let\'s authorize the file manager.',
    openPod: 'Now let\'s browse the contents of the Pod.',
    openContainer: 'Then, we\'ll look inside the haiku-pad container.',
    openWork: 'Each haiku gets a container of its own.',
    openHaiku: 'Here\'s the haiku itself, as plain text that any app can read.',
    openMeta: 'And beside it, a little file that describes it: its title, and that it\'s a poem, in the genre haiku. ' +
        'That\'s how other apps can find it.',
    closing: 'So the haiku lives in the user\'s own Pod, open to any app they choose.'
};

/** Words the voice says differently from how the subtitles spell them. */
export const pronunciations: Record<string, string> = {};

/**
 * Lines to voice again, with a take number for each. The voice samples its output, so a line that comes out wrong,
 * such as a statement that goes up at the end like a question, can be voiced afresh by giving it the next take.
 */
export const takes: Record<string, number> = {};

/**
 * Lines voiced with settings of their own, in place of narrate.py's: a lower `exaggeration` is calmer, and a lower
 * `cfgWeight` slower and more deliberate.
 */
export const voiceSettings: Record<string, {exaggeration?: number; cfgWeight?: number}> = {
    save: {cfgWeight: 0.3},
    authoriseApp: {exaggeration: 0.35},
    saved: {exaggeration: 0.3}
};
