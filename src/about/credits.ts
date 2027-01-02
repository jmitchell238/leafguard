import { SONGS } from '../audio/songs';

/** Words and library list for the About screen. One source: the LICENSE file and tests check it. */

export const COMPANY = '238 Apps';

/** Every runtime dependency in package.json, with the license its package declares. */
export const LIBRARIES: readonly { pkg: string; name: string; license: string }[] = [
  { pkg: 'phaser', name: 'Phaser', license: 'MIT' },
  { pkg: 'idb-keyval', name: 'idb-keyval', license: 'Apache-2.0' },
  { pkg: 'zod', name: 'zod', license: 'MIT' },
];

/** Third-party art that is not a code library. */
export const ASSETS: readonly { name: string; license: string }[] = [
  { name: 'Kenney UI icons', license: 'CC0' },
  { name: 'Music by Kevin MacLeod (incompetech.com)', license: 'CC BY 4.0' },
];

export const COPYRIGHT_LINE = `Copyright (c) 2026 ${COMPANY}. All rights reserved.`;
export const PERMISSION_LINE = `No one may copy, modify or redistribute the code or images of this game without written permission from ${COMPANY}.`;
export const THIRD_PARTY_LINE = 'Third-party parts keep their own licenses:';

export interface AboutSection {
  heading: string;
  /** Short paragraphs; each is drawn as its own block so the scroller can hide whole blocks. */
  paragraphs: string[];
}

/** The credit each song's licence asks for: title, author, source, licence and what was changed. */
export function songLines(): string[] {
  return SONGS.map(
    (s) => `Music: "${s.title}" by ${s.author}. Source: ${s.source} Licence: ${s.license}, ${s.licenseUrl} Changes: ${s.changes}.`,
  );
}

export function thirdPartyLines(): string[] {
  return [...LIBRARIES.map((l) => `${l.name} - ${l.license}`), ...ASSETS.map((a) => `${a.name} - ${a.license}`)];
}

export function aboutSections(version: string): AboutSection[] {
  return [
    {
      heading: 'About',
      paragraphs: [
        `Leafguard: Treehouse Defenders is free to play, made for Arcade Hub by ${COMPANY}.`,
        `Version ${version}`,
      ],
    },
    {
      heading: 'Copyright & License',
      paragraphs: [COPYRIGHT_LINE, PERMISSION_LINE, THIRD_PARTY_LINE, ...thirdPartyLines()],
    },
    {
      heading: 'Terms of Use',
      paragraphs: ['This game is provided as-is, for fun, with no warranty of any kind.'],
    },
    {
      heading: 'Privacy',
      paragraphs: [
        'No accounts. No ads. No purchases. No tracking.',
        'Your progress is saved only on this device.',
      ],
    },
    {
      heading: 'Credits',
      paragraphs: [
        "The painted art was generated with AI using Figma's image generator, from original prompts, in a storybook style.",
        'UI icons by Kenney (CC0).',
        'Sound effects made for this game with ElevenLabs from our own descriptions, then trimmed and volume adjusted.',
        "The friends' voice is a recorded text-to-speech voice.",
        ...songLines(),
        `Built with Phaser (MIT) and these libraries: ${LIBRARIES.map((l) => `${l.name} (${l.license})`).join(', ')}.`,
      ],
    },
  ];
}
