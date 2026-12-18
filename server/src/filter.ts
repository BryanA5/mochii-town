// Minimal Spanish profanity filter. Extend the list as the community needs.
const BAD = [
  'puta', 'puto', 'mierda', 'pendejo', 'pendeja', 'verga', 'chinga', 'concha', 'culiao', 'culiado',
  'weon', 'huevon', 'maricon', 'cabron', 'carajo', 'gonorrea', 'malparido', 'hijueputa', 'coño', 'pelotudo',
];

const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/@/g, 'a');

export function cleanChat(text: string): string {
  return text
    .split(/(\s+)/)
    .map((w) => (BAD.some((b) => normalize(w).includes(normalize(b))) ? '*'.repeat(w.length) : w))
    .join('');
}
