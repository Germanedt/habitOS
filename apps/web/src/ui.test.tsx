// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { StatsLine } from './ui';

const base = { opportunities: 0, complete: 0, partial: 0, missed: 0, consistency: null, interruptions: 0, recoveries: 0 };
it('no muestra porcentajes sin datos y destaca la recuperación', () => {
  const r = render(<StatsLine s={base} />);
  expect(screen.getByText('Aún sin datos')).toBeTruthy();
  r.rerender(<StatsLine s={{ ...base, opportunities: 4, complete: 3, consistency: 0.75, recoveries: 1 }} />);
  expect(screen.getByText('Consistencia 75 %')).toBeTruthy();
  expect(screen.getByText('Has retomado 1 vez')).toBeTruthy();
});
