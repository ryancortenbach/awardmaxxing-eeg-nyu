export const number = (name, label, min, max, value = '', step = 'any') => ({ name, label, min, max, value, step, kind: 'number' });
export const integer = (name, label, min, max, value = '') => number(name, label, min, max, value, 1);
export const select = (name, label, options) => ({ name, label, options, kind: 'select' });
export const metric = (label, value) => ({ label, value });
export const result = (...metrics) => ({ metrics });
export const note = (message, ...metrics) => ({ message, metrics });
