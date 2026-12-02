import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SchoolMap } from './SchoolMap';

describe('SchoolMap', () => {
  it('renders only the effects a beat names, and gated by intensity', () => {
    // nurse -> bloodstain (floor 2). At intensity 5 it is visible with its label.
    render(
      <SchoolMap
        intensity={5}
        mapEffects={[{ characterId: 'nurse', effect: 'bloodstain' }]}
        affectedCharacterIds={['nurse']}
      />,
    );
    expect(screen.getByText(/blood pooling/i)).toBeInTheDocument();
  });

  it('does not render an effect below its intensity floor', () => {
    // kaputEyes floor is 4; at intensity 2 it must not render.
    render(
      <SchoolMap
        intensity={2}
        mapEffects={[{ characterId: 'auntie', effect: 'kaputEyes' }]}
        affectedCharacterIds={['auntie']}
      />,
    );
    expect(screen.queryByText(/eyes/i)).not.toBeInTheDocument();
  });

  it('renders the floorplan label', () => {
    render(<SchoolMap intensity={1} mapEffects={[]} affectedCharacterIds={[]} />);
    expect(screen.getByRole('img', { name: /school floorplan/i })).toBeInTheDocument();
  });
});
