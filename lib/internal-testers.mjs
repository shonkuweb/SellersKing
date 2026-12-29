const FIRST_NAMES = [
  'Aarav', 'Ananya', 'Rohan', 'Priya', 'Vikram', 'Neha', 'Arjun', 'Sneha', 'Kabir', 'Ishita',
  'Siddharth', 'Meera', 'Rahul', 'Kavya', 'Aditya', 'Pooja', 'Nikhil', 'Riya', 'Karan', 'Divya',
];

const LAST_NAMES = [
  'Sen', 'Roy', 'Das', 'Ghosh', 'Bose',
];

/**
 * Deterministic list of 100 clearly-labeled Internal Tester records using
 * reserved RFC 2606 @example.com addresses. Kept separate from the live
 * Customer table so real customer metrics and production data stay clean.
 */
export const INTERNAL_TESTERS = Array.from({ length: 100 }, (_, index) => {
  const num = index + 1;
  const padded = String(num).padStart(3, '0');
  const first = FIRST_NAMES[index % FIRST_NAMES.length];
  const last = LAST_NAMES[Math.floor(index / FIRST_NAMES.length) % LAST_NAMES.length];
  const name = `${first} ${last}`;
  const email = `${first.toLowerCase()}.${last.toLowerCase()}.${padded}@example.com`;
  return {
    id: `internal-tester-${padded}`,
    name,
    email,
    status: 'Signed In',
    label: 'Internal Tester',
  };
});
