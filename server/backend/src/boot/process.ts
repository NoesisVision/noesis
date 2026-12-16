console.log = (...args: unknown[]) => console.error(...args);

export const production = process.env.NODE_ENV === 'production';
