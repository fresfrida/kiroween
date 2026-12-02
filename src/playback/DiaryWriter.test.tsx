import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DiaryWriter } from './DiaryWriter';
import type { Beat } from '../shared/timeline';

const beats: Beat[] = [
  { id: 'b1', diaryLines: ['line one', 'line two'], surpriseLine: 'surprise one', thoughts: [], mapEffects: [] },
  { id: 'b2', diaryLines: ['line three', 'line four'], surpriseLine: 'the final surprise', thoughts: [], mapEffects: [] },
];

describe('DiaryWriter', () => {
  it('reveals only the given number of lines in the active beat', () => {
    render(<DiaryWriter beats={beats} activeIndex={0} revealedLines={1} isSurprise={false} reducedMotion={false} />);
    expect(screen.getByText('line one')).toBeInTheDocument();
    expect(screen.queryByText('line two')).not.toBeInTheDocument();
  });

  it('accumulates: earlier beats stay on the page as later beats are written', () => {
    // On beat 2, one line revealed. Beat 1 (lines + its surprise) must remain.
    render(<DiaryWriter beats={beats} activeIndex={1} revealedLines={1} isSurprise={false} reducedMotion={false} />);
    expect(screen.getByText('line one')).toBeInTheDocument();
    expect(screen.getByText('line two')).toBeInTheDocument();
    expect(screen.getByText('surprise one')).toBeInTheDocument();
    expect(screen.getByText('line three')).toBeInTheDocument();
    expect(screen.queryByText('line four')).not.toBeInTheDocument();
  });

  it('only the newest revealed line carries the ink animation class', () => {
    render(<DiaryWriter beats={beats} activeIndex={1} revealedLines={1} isSurprise={false} reducedMotion={false} />);
    // Settled earlier line: no animation class.
    expect(screen.getByText('line one').className).not.toContain('diary-line--in');
    // Newest line: animation class.
    expect(screen.getByText('line three').className).toContain('diary-line--in');
  });

  it('the final surprise lands last with its inky treatment when motion is allowed', () => {
    render(<DiaryWriter beats={beats} activeIndex={1} revealedLines={2} isSurprise={true} reducedMotion={false} />);
    const surprise = screen.getByText('the final surprise');
    expect(surprise.className).toContain('diary-surprise--inky');
  });

  it('under reduced motion shows all accumulated text with no animation classes', () => {
    render(<DiaryWriter beats={beats} activeIndex={1} revealedLines={2} isSurprise={true} reducedMotion={true} />);
    expect(screen.getByText('the final surprise').className).not.toContain('diary-surprise--inky');
    expect(screen.getByText('line three').className).not.toContain('diary-line--in');
    // The whole entry is present.
    for (const t of ['line one', 'line two', 'surprise one', 'line three', 'line four', 'the final surprise']) {
      expect(screen.getByText(t)).toBeInTheDocument();
    }
  });
});
