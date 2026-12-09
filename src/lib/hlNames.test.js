import { describe, expect, test } from 'bun:test';
import { isHlName, mapHlRecordToProfile } from './hlNames';

const record = {
  name: {
    owner: '0x1111111111111111111111111111111111111111',
    resolved: '0xF26F5551E96aE5162509B25925fFfa7F07B2D652',
    name: 'testooor.hl',
  },
  data: {
    records: {
      Avatar: 'https://i.imgur.com/NkLosnp.jpeg',
      Twitter: 'https://x.com/hlnames',
      Discord: 'https://discord.gg/9bTeZgE8E3',
      Bio: 'Senior Quality Assurance Cat',
      REDIRECT: 'https://www.youtube.com/watch?v=efAQnrg27l8',
    },
  },
};

describe('HL Names profile mapping', () => {
  test('maps the resolved wallet and profile records', () => {
    const profile = mapHlRecordToProfile('testooor.hl', record);
    expect(profile.address).toBe('0xF26F5551E96aE5162509B25925fFfa7F07B2D652');
    expect(profile.hlDomain).toBe('testooor.hl');
    expect(profile.avatar).toBe('https://i.imgur.com/NkLosnp.jpeg');
    expect(profile.description).toBe('Senior Quality Assurance Cat');
    expect(profile.links.twitter).toEqual({ link: 'https://x.com/hlnames', handle: 'hlnames' });
    expect(profile.links.discord.link).toBe('https://discord.gg/9bTeZgE8E3');
    expect(profile.website).toBe('https://www.youtube.com/watch?v=efAQnrg27l8');
  });

  test('falls back to the owner when nothing is resolved, and rejects names with no wallet', () => {
    const zero = '0x0000000000000000000000000000000000000000';
    const owned = mapHlRecordToProfile('a.hl', { name: { owner: record.name.owner, resolved: zero } });
    expect(owned.address).toBe(record.name.owner);
    expect(mapHlRecordToProfile('a.hl', { name: { owner: zero, resolved: zero } })).toBeNull();
  });

  test('builds a link from a bare handle', () => {
    const profile = mapHlRecordToProfile('a.hl', { name: { owner: record.name.owner }, data: { records: { X: '@jeff' } } });
    expect(profile.links.twitter).toEqual({ link: 'https://x.com/jeff', handle: 'jeff' });
  });

  test('recognises only .hl names', () => {
    expect(isHlName('Testooor.hl')).toBe(true);
    expect(isHlName('jeff.eth')).toBe(false);
  });
});
