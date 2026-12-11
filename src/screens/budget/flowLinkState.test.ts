import { parseOpenLinks, serializeOpenLinks } from './flowLinkState';

describe('flow link open state', () => {
  it('defaults to all closed', () => {
    expect(parseOpenLinks(null).size).toBe(0);
    expect(parseOpenLinks('').size).toBe(0);
  });
  it('ignores unknown ids and round-trips in a fixed order', () => {
    const open = parseOpenLinks('top,bogus,where');
    expect([...open].sort()).toEqual(['top', 'where']);
    expect(serializeOpenLinks(open)).toBe('where,top');
  });
});
