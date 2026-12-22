// Short ways of reaching the page, and what is remembered between visits.
export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];

/** Makes an element, with a class, inside a parent. */
export const el = (tag, className, parent) => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  parent?.append(e);
  return e;
};

export const store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem('fleurus.' + k));
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('fleurus.' + k, JSON.stringify(v));
    } catch {
      /* not kept */
    }
  },
};
