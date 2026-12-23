// Logs during development only: a release build shouldn't write API errors
// and user data to the phone's system log. Real crashes go through crash.js.
export const devLog = (...args) => {
  // typeof: __DEV__ doesn't exist under node --test.
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.log(...args);
};
