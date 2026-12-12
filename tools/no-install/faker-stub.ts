// Stand-in for @faker-js/faker in no-install runs. The seed only uses it for complainant names, so the
// institutions, cases, clusters and planted overlaps are identical; only complainant names differ.
const FIRST = ['Arun', 'Priya', 'Karthik', 'Divya', 'Rahul', 'Sneha', 'Vikram', 'Anjali', 'Suresh', 'Meena'];
const LAST = ['Kumar', 'Sharma', 'Iyer', 'Reddy', 'Das', 'Nair', 'Patel', 'Singh', 'Rao', 'Gupta'];
let i = 0;
export const fakerEN_IN = {
  seed(_n: number) { i = 0; },
  person: { firstName: () => FIRST[i++ % FIRST.length], lastName: () => LAST[(i * 7) % LAST.length] },
};
