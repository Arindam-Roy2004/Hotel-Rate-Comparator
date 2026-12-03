/**
 * Cities the mock suppliers treat specially (backend/src/modules/mock-suppliers/scenarios.ts),
 * offered as one-click examples so every scenario can be tried from the page.
 * Any other city works too and gets a normal answer from both suppliers.
 */
export const DEMO_CITIES = [
  { city: 'Delhi', hint: 'A is cheaper' },
  { city: 'Mumbai', hint: 'B is cheaper' },
  { city: 'Goa', hint: 'Same rate' },
  { city: 'Jaipur', hint: 'A fails' },
  { city: 'Shimla', hint: 'Both fail' },
  { city: 'Kolkata', hint: 'A is empty' },
  { city: 'Atlantis', hint: 'Both empty' },
  { city: 'Pune', hint: 'A takes 8s' },
  { city: 'Chennai', hint: 'A fails twice' },
  { city: 'Bengaluru', hint: 'B takes 3s' },
] as const;
