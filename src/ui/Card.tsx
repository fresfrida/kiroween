/**
 * Card / panel primitive. Tokens only. Wraps content in a raised surface.
 */

import type { HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  raised?: boolean;
}

export function Card({ raised = false, className = '', ...rest }: CardProps) {
  return <div className={`card ${raised ? 'card--raised' : ''} ${className}`.trim()} {...rest} />;
}
