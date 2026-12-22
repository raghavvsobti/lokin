import { usable } from '../gifs';

describe('SCROLL-Gif the GIF list from the server', () => {
  it('SCROLL-Gif-01 only https GIPHY media with a plain id is kept', () => {
    expect(usable([
      { id: 'abc123', url: 'https://media1.giphy.com/media/abc123/200.gif' },
      { id: 'abc124', url: 'http://media1.giphy.com/media/abc124/200.gif' },
      { id: 'abc125', url: 'https://evil.example/giphy.com/x.gif' },
      { id: 'abc126', url: 'https://notgiphy.com/x.gif' },
      { id: '../../x', url: 'https://media1.giphy.com/x.gif' },
      { id: 7, url: 'https://media1.giphy.com/x.gif' },
      null,
    ])).toEqual([{ id: 'abc123', url: 'https://media1.giphy.com/media/abc123/200.gif' }]);
    expect(usable('nope')).toEqual([]);
  });
});
