/** Which of the three story steps shows at scroll progress p (0..1), and how far through the steps we are (0..3). */
export function storyStep(p: number) {
  const seg = Math.min(3, Math.max(0, p * 3));
  return { active: Math.min(2, Math.floor(seg)), seg };
}

