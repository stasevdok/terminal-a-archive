export const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const categories = ['Творчество закулисья', 'Повседневная жизнь', 'Рабочий процесс'];
export const prefixes = ['B', 'D', 'W'];
export const sections = {
  catalog: 'Артефакты',
  people: 'Люди',
  events: 'События',
  sets: 'Подборки',
} as const;
export const groups = ['people', 'events', 'sets'] as const;
export type Group = (typeof groups)[number];
export type Media = { src: string; label: string };
export type Item = {
  code: string;
  title: string;
  desc: string;
  date: string;
  category: string;
  people: string[];
  events: string[];
  sets: string[];
  files: Media[];
  published: boolean;
  visible: boolean;
};
export type Archive = {
  version: 1;
  rev: number;
  next: number;
  items: Item[];
  catalogEdition?: number;
};
export const story = 'Подсудное дело и недели чистоты';
export const quote =
  '«Неделя чистоты вообще появилась в „Терминале“, потому что в какой-то момент я поняла, что нас буквально атаковал мусор и срочно нужно предпринимать какие-то меры».';
export const empty: Item = {
  code: '',
  title: '',
  desc: '',
  date: '',
  category: '',
  files: [],
  people: [],
  events: [],
  sets: [],
  published: false,
  visible: false,
};
const common = { ...empty, visible: true, published: true, category: categories[1], sets: [story] };
export const initialArchive: Archive = {
  version: 1,
  rev: 0,
  next: 14,
  items: [
    {
      ...common,
      code: 'T-D-000013',
      title: 'Указ о санкциях за немытую посуду',
      date: '05.03.2026',
      desc: '«Верховный совет диктатуры чистоты» постановил наказывать за немытую посуду. Указ написан от руки. Что именно грозит нарушителю, поясняет сноска под текстом.',
      files: [{ src: 'decree', label: '' }],
    },
    {
      ...common,
      code: 'T-D-000012',
      title: 'Подсудное дело',
      date: '08.2025',
      people: ['Майя Ковальски', 'Диана Паллади'],
      events: ['Неделя чистоты'],
      desc: 'У мойки на кухне «Терминала А» повесили список наказаний за грязную посуду. За одну чашку полагался минус в карму, за гору тарелок — гневный видеокружок от Майи или Дианы и перерождение в губку.',
      files: [
        { src: 'case', label: '' },
        { src: 'kitchen', label: '' },
      ],
    },
  ],
};
export function codeFor(n: number, c: string) {
  const prefix = prefixes[categories.indexOf(c)] || 'A';
  return 'T-' + prefix + '-' + String(n).padStart(6, '0');
}
const catalogFile = /^stories\/[a-z0-9-]+$/;
export function src(m: Media, preview = false) {
  if (m.src.startsWith('data:')) return m.src;
  if (catalogFile.test(m.src)) {
    const name = preview ? m.src.replace('stories/', 'stories/thumb/') : m.src;
    return base + '/archive/' + name + '.webp';
  }
  return base + '/archive/' + m.src + '.jpg';
}
export const normalize = (s: string) =>
  s
    .toLocaleLowerCase('ru')
    .replace(/ё/g, 'е')
    .replace(/\u2011/g, '-')
    .replace(/\u00a0/g, ' ')
    .trim();
export const uniq = (list: string[]) => Array.from(new Set(list.filter(Boolean)));
export const available = (a: Item) => a.published && a.visible;
export const sectionHash = (k: string, v = '') => '#/' + k + (v ? '/' + encodeURIComponent(v) : '');
export const groupValues = (items: Item[], k: Group) =>
  uniq(items.flatMap((a) => a[k])).sort((a, b) => a.localeCompare(b, 'ru'));
const months =
  'январь февраль март апрель май июнь июль август сентябрь октябрь ноябрь декабрь'.split(' ');
const gen =
  'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
export function parseDate(value: string) {
  const a = value.trim().split('.').map(Number);
  const [d, m, y] = [a.at(-3) ?? 1, a.at(-2) ?? 1, a.at(-1) ?? 0];
  const date = new Date(y, m - 1, d);
  if (
    a.length > 3 ||
    !/^\d{4}$/.test(value.trim().split('.').at(-1)!) ||
    y < 1000 ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d ||
    date.getFullYear() !== y
  )
    return null;
  return {
    key: y * 10000 + m * 100 + d,
    year: y,
    text:
      a.length === 1
        ? String(y)
        : a.length === 2
          ? months[m - 1][0].toUpperCase() + months[m - 1].slice(1) + ' ' + y
          : d + ' ' + gen[m - 1] + ' ' + y,
  };
}
export const dateParts = (value: string) => value.split(/\s*[-–—]\s*/).map(parseDate);
export function validDate(s: string) {
  if (!s) return true;
  const parts = dateParts(s);
  return parts.length <= 2 && parts.every(Boolean) && parts[0]!.key <= parts.at(-1)!.key;
}
export const fullDate = (s: string) =>
  dateParts(s)
    .map((p) => p?.text)
    .join(' — ');
export const stamp = (s: string) => dateParts(s).at(-1)?.key ?? 0;
export function matches(a: Item, query: string) {
  const txt = normalize(
    [a.title, a.code, a.desc, a.date, a.category, ...a.people, ...a.events, ...a.sets].join(' '),
  );
  return normalize(query)
    .split(/\s+/)
    .every(
      (t) =>
        txt.includes(t) ||
        a.code.toLowerCase().replaceAll('-', '').includes(t.replace(/[-—–]/g, '')),
    );
}
export function readArchive(value: unknown): Archive {
  const v = value as Archive;
  const ids = new Set<string>();
  const bad = () => {
    throw new Error('Проверьте файл. Нужна копия архива Терминала А.');
  };
  const isString = (s: unknown) => typeof s === 'string' && s.length <= 50000;
  if (
    !v ||
    v.version !== 1 ||
    (v.catalogEdition !== undefined &&
      (!Number.isSafeInteger(v.catalogEdition) || v.catalogEdition < 0)) ||
    !Number.isSafeInteger(v.rev) ||
    v.rev < 0 ||
    !Array.isArray(v.items) ||
    !Number.isSafeInteger(v.next) ||
    v.next < 1
  )
    bad();
  for (const i of v.items) {
    if (
      !i ||
      ![i.code, i.title, i.date, i.category, i.desc].every(isString) ||
      !/^T-[ABDW]-\d{6,12}$/.test(i.code) ||
      !i.title.trim() ||
      ids.has(i.code) ||
      !validDate(i.date) ||
      (i.category && !categories.includes(i.category)) ||
      Number(i.code.slice(4)) >= v.next
    )
      bad();
    ids.add(i.code);
    if (
      typeof i.visible !== 'boolean' ||
      typeof i.published !== 'boolean' ||
      !Array.isArray(i.files) ||
      i.files.length > 30
    )
      bad();
    for (const k of groups)
      if (!Array.isArray(i[k]) || i[k].some((s) => !isString(s) || !s.trim())) bad();
    for (const f of i.files)
      if (
        !f ||
        !isString(f.label) ||
        typeof f.src !== 'string' ||
        (!['decree', 'case', 'kitchen'].includes(f.src) &&
          !catalogFile.test(f.src) &&
          !/^data:image\/(jpeg|png|webp|gif);base64,[a-zA-Z0-9+/]+=*$/.test(f.src))
      )
        bad();
  }
  return v;
}
