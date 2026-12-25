// The six fictional people of the Examples page, drawn as SVG text. `id` is their recording in
// public/data/examples.json.

export interface Person {
  id: number
  name: string
  skin: string
  shade: string
  hair: string
  top: string
  back: (hair: string) => string
  front: (hair: string) => string
  extra: (hair: string) => string
}

const HEAD = 'M37 50C37 32 46 24 60 24S83 32 83 50C83 66 76 82 60 82S37 66 37 50Z';
export const PEOPLE: Person[] = [
  { id: 23, name: 'Maya', skin: '#9a5f43', shade: '#7f4a33', hair: '#231517', top: '#d6a54a',
    back: h => `<g fill="${h}"><circle cx="60" cy="40" r="28"/><circle cx="36" cy="46" r="14"/><circle cx="84" cy="46" r="14"/><circle cx="41" cy="30" r="13"/><circle cx="79" cy="30" r="13"/><circle cx="60" cy="23" r="14"/><circle cx="34" cy="62" r="10"/><circle cx="86" cy="62" r="10"/></g>`,
    front: h => `<path fill="${h}" d="M37 50C33 30 46 20 60 20S87 30 83 50C80 42 77 36 72 34C66 40 50 42 40 38C38 42 37 46 37 50Z"/>`,
    extra: () => `<g fill="none" stroke="#f0c04a" stroke-width="2"><circle cx="37" cy="66" r="4"/><circle cx="83" cy="66" r="4"/></g>` },
  { id: 16, name: 'Daniel', skin: '#efbf9f', shade: '#d69c7d', hair: '#6b4429', top: '#4f7f6e',
    back: () => '',
    front: h => `<path fill="${h}" d="M36 52C32 30 42 19 58 19C76 17 88 30 84 52L80 50C80 42 78 37 74 33C64 37 52 36 46 31C42 36 40 42 40 50Z"/><path d="M47 30C54 24 66 23 74 27" stroke="#8a5b38" stroke-width="2" fill="none"/>`,
    extra: () => `<path d="M40 60C42 76 50 82 60 82S78 76 80 60C76 70 70 72 60 72S44 70 40 60Z" fill="#8a5b3f" opacity=".22"/>` },
  { id: 8, name: 'Priya', skin: '#b97c56', shade: '#9c6341', hair: '#1b1216', top: '#2a65a8',
    back: h => `<path fill="${h}" d="M60 17C34 17 30 42 32 62C33 80 28 92 26 100C40 108 80 108 94 100C92 92 87 80 88 62C90 42 86 17 60 17Z"/>`,
    front: h => `<path fill="${h}" d="M60 22C44 22 36 34 37 56C45 52 56 42 60 30C64 42 75 52 83 56C84 34 76 22 60 22Z"/>`,
    extra: () => `<g fill="#e8b84a"><circle cx="37" cy="65" r="2.600"/><circle cx="83" cy="65" r="2.600"/><circle cx="60" cy="44" r="1.800" fill="#8d1f2c"/></g>` },
  { id: 13, name: 'Marcus', skin: '#70442f', shade: '#5b3525', hair: '#171012', top: '#8593ab',
    back: () => `<path fill="#71809a" d="M30 98C32 80 44 74 60 74S88 80 90 98Z"/>`,
    front: h => `<path fill="${h}" d="M37 48C35 30 45 22 60 22S85 30 83 48C81 40 79 35 74 32C66 30 54 30 46 32C41 35 39 40 37 48Z"/>`,
    extra: h => `<path fill="${h}" d="M38 56C39 76 48 86 60 86S81 76 82 56C78 62 74 64 70 64C66 61 54 61 50 64C46 64 42 62 38 56Z"/><path d="M52 70C57 73 63 73 68 70" stroke="#d99b85" stroke-width="2.400" fill="none" stroke-linecap="round"/><g fill="none" stroke="#e7e2dc" stroke-width="1.800"><rect x="43" y="47" width="14" height="11" rx="3"/><rect x="63" y="47" width="14" height="11" rx="3"/><path d="M57 51h6M43 51l-6-2M77 51l6-2"/></g><path d="M52 96v18M68 96v18" stroke="#e7e5e8" stroke-width="2.500"/>` },
  { id: 2, name: 'Elena', skin: '#e3ac87', shade: '#c98e6b', hair: '#b9b6bb', top: '#8a5570',
    back: h => `<path fill="${h}" d="M60 17C36 17 31 36 32 54C33 66 30 74 33 80C40 84 46 80 48 76H72C74 80 80 84 87 80C90 74 87 66 88 54C89 36 84 17 60 17Z"/>`,
    front: h => `<path fill="${h}" d="M36 54C33 32 44 20 62 21C76 22 86 34 84 54C79 44 74 37 68 33C60 42 48 46 39 46Z"/><path d="M67 30C60 38 52 42 42 43" stroke="#e6e4e8" stroke-width="2" fill="none"/>`,
    extra: () => `<path d="M48 92L60 108L72 92L66 90H54Z" fill="#f3efe9"/><g fill="#fff"><circle cx="37" cy="66" r="2.800"/><circle cx="83" cy="66" r="2.800"/></g><g stroke="#b77a5a" stroke-width="1.200" fill="none"><path d="M42 57l4 1M78 57l-4 1"/></g>` },
  { id: 28, name: 'Kenji', skin: '#e8b890', shade: '#cd9a72', hair: '#141114', top: '#2f3f63',
    back: () => '',
    front: h => `<path fill="${h}" d="M36 52C33 36 36 28 42 24C44 14 62 10 76 17C86 22 88 36 84 52L80 48C80 40 78 36 75 33C64 34 52 31 48 27C44 32 40 38 40 48Z"/>`,
    extra: () => `<path d="M46 90L60 120L74 90Z" fill="#f6f5f7"/><path d="M46 90l8 16 6-12zM74 90l-8 16-6-12z" fill="#fff" stroke="#c9c7cd"/><g fill="none" stroke="#3a3138" stroke-width="1.800"><circle cx="50" cy="53" r="7.500"/><circle cx="70" cy="53" r="7.500"/><path d="M57.500 52q2.500-2 5 0M42.500 52l-5-2M77.500 52l5-2"/></g>` }
];
/** The inside of the 100 x 100 avatar picture. */
export function portrait(p: Person): string {
  return `<rect x="10" y="6" width="100" height="100" fill="#e3edf6"/>
${p.back(p.hair)}
<path d="M14 120C16 96 34 88 50 87H70C86 88 104 96 106 120Z" fill="${p.top}"/>
<path d="M50 68V90C54 96 66 96 70 90V68Z" fill="${p.shade}"/>
<g fill="${p.skin}"><ellipse cx="37.500" cy="56" rx="4.500" ry="6.500"/><ellipse cx="82.500" cy="56" rx="4.500" ry="6.500"/><path d="${HEAD}"/></g>
${p.front(p.hair)}
<g stroke="${p.name === 'Elena' ? '#8b8589' : '#241719'}" stroke-width="2.200" fill="none" stroke-linecap="round"><path d="M46 47q4-2.500 9-.5M65 46.500q5-2 9 .5"/></g>
<g fill="#241719"><ellipse cx="50.500" cy="53" rx="2.300" ry="2.800"/><ellipse cx="69.500" cy="53" rx="2.300" ry="2.800"/></g>
<path d="M61 55q-1 7-3 9q2 2 5 1" stroke="${p.shade}" stroke-width="2" fill="none" stroke-linecap="round"/>
${p.name === 'Marcus' ? '' : '<path d="M52 71q8 6 16 0" stroke="#8a3330" stroke-width="2.400" fill="none" stroke-linecap="round"/>'}
${p.extra(p.hair)}`
}
