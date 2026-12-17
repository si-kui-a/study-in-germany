import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CityIllustration, KNOWN_CITY_KEYS } from '../src/assets/cities';

// Pins the exact SVG markup of every city illustration (plus the fallback), so
// pulling the shared <svg> wrapper into one component cannot change a pixel:
// same markup = same render. Update the snapshot only for an intended redraw.
describe('城市插圖輸出固定', () => {
  it.each([...KNOWN_CITY_KEYS, 'no-such-city'])('%s', (key) => {
    expect(renderToStaticMarkup(<CityIllustration cityKey={key} className="c" />)).toMatchSnapshot();
  });
});
