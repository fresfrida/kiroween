import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DiaryWriter } from './DiaryWriter';
import type { Beat } from '../shared/timeline';

const beat: Beat = {
  id: 'b1',
  diaryLines: ['line one', 'line two'],
  surpriseLine: 'the surprise',
  thoughts: [],
  mapEffects: [],
};

describe('DiaryWriter', () => {
  it('reveals only the given number of lines', () => {
    render(<DiaryWriter beat={beat} revealedLines={1} isSurprise={false} reducedMotion={false} />);
    expect(screen.getByText('line one')).toBeInTheDocument();
    expect(screen.queryByText('line two')).not.toBeInTheDocument();
  });

  it('under reduced motion uses the static class (no animation class)', () => {
    render(<DiaryWriter beat={beat} revealedLines={2} isSurprise={true} reducedMotion={true} />);
    const surprise = screen.getByText('the surprise');
    expect(surprise.className).toContain('diary-surprise');
    expect(surprise.className).not.toContain('diary-surprise--inky');
  });

  it('with motion allowed applies the inky animation class to the surprise line', () => {
    render(<DiaryWriter beat={beat} revealedLines={2} isSurprise={true} reducedMotion={false} />);
    expect(screen.getByText('the surprise').className).toContain('diary-surprise--inky');
  });
});
