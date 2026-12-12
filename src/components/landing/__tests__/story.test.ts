import { describe, expect, it } from 'vitest';
import { storyStep } from '../story';

describe('landing story steps', () => {
  it('shows each of the three steps for its own third of the scroll', () => {
    expect(storyStep(0).active).toBe(0);
    expect(storyStep(0.1).active).toBe(0);
    expect(storyStep(0.5).active).toBe(1);
    expect(storyStep(0.9).active).toBe(2);
    expect(storyStep(1).active).toBe(2);
  });
  it('fills the third progress bar by the end of the pin', () => {
    expect(storyStep(1).seg - 2).toBe(1);
    expect(storyStep(0.9).seg - 2).toBeCloseTo(0.7);
  });
  it('clamps progress outside 0..1', () => {
    expect(storyStep(-0.5)).toEqual({ active: 0, seg: 0 });
    expect(storyStep(2).active).toBe(2);
  });
});
