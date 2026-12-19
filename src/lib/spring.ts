/**
 * v16.1 · shared spring vocabulary (crisp, tactile, no infinite loops).
 * Every transform spring is switched off automatically for users who ask for reduced motion
 * (MotionConfig reducedMotion="user" in main.tsx + CSS @media prefers-reduced-motion).
 */
export const SPRING_PRESS = { type: 'spring', stiffness: 640, damping: 34, mass: 0.55 } as const
export const SPRING_HOVER = { type: 'spring', stiffness: 380, damping: 26, mass: 0.6 } as const
export const SPRING_REVEAL = { type: 'spring', stiffness: 130, damping: 20, mass: 0.9 } as const
export const SPRING_PILL = { type: 'spring', stiffness: 560, damping: 34, mass: 0.6 } as const
