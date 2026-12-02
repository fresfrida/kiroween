/**
 * Badge primitive: a small pill for a label (e.g. the chosen intensity). Tokens
 * only; `tone` picks a token-backed accent.
 */

import type { HTMLAttributes } from 'react';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'blood' | 'glow';
}

export function Badge({ tone = 'neutral', className = '', ...rest }: BadgeProps) {
  return <span className={`badge badge--${tone} ${className}`.trim()} {...rest} />;
}
