import { GESTURE, KICK, PASS } from '../tuning';

/** A press this short is a tap, as a share of a full charge: all taps are the same pass. */
const TAP = GESTURE.tap / KICK.charge;

/** How much of a pass it is, from nought for a tap to one for a button held to the end. */
export const passShare = (power: number): number => Math.min(1, Math.max(0, (power - TAP) / (1 - TAP)));

/** How far a pass goes, or a lob. */
export const passReach = (power: number): number => PASS.near + (PASS.far - PASS.near) * passShare(power);

/** How long to hold it, as a share of a full charge, for it to go this far. */
export const passPower = (far: number): number => (far <= PASS.near ? TAP / 2 : Math.min(1, TAP + ((far - PASS.near) / (PASS.far - PASS.near)) * (1 - TAP)));
