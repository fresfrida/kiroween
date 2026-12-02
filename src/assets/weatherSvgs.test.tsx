import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WeatherSvg } from './weatherSvgs';

describe('WeatherSvg', () => {
  it('is calm/overcast at intensity 1 with no rain and no lightning', () => {
    const { container } = render(<WeatherSvg intensity={1} />);
    expect(screen.getByRole('img', { name: /calm overcast/i })).toBeInTheDocument();
    expect(container.querySelector('.weather__rain')).toBeNull();
    expect(container.querySelector('.weather__lightning')).toBeNull();
  });

  it('shows rain but no lightning at light-rain intensities (2-3)', () => {
    const { container } = render(<WeatherSvg intensity={3} />);
    expect(screen.getByRole('img', { name: /light rain/i })).toBeInTheDocument();
    expect(container.querySelector('.weather__rain')).not.toBeNull();
    expect(container.querySelector('.weather__lightning')).toBeNull();
  });

  it('shows a full thunderstorm with lightning at intensity 4-5', () => {
    const { container } = render(<WeatherSvg intensity={5} />);
    expect(screen.getByRole('img', { name: /thunderstorm with lightning/i })).toBeInTheDocument();
    expect(container.querySelector('.weather__rain')).not.toBeNull();
    expect(container.querySelector('.weather__lightning')).not.toBeNull();
  });
});
