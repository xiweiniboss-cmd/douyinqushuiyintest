// Preload before every suite. Tests explicitly register the endpoints they exercise.
globalThis.fetch = async () => { throw new Error('Unregistered external fetch'); };
