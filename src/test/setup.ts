import '@testing-library/jest-dom';

// jsdom does not implement Element.scrollIntoView; components that keep the
// newest diary line in view call it. Stub it so rendering never throws in tests.
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}
