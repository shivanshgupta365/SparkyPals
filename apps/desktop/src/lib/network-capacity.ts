import { NETWORK_CAPACITY } from "@sparkypals/contracts";

export class SlidingWindowGate {
  private acceptedAt: number[] = [];

  constructor(
    private limit: number,
    private windowMs: number,
  ) {}

  accept(now = Date.now()) {
    this.acceptedAt = this.acceptedAt.filter((timestamp) => timestamp > now - this.windowMs);
    if (this.acceptedAt.length >= this.limit) return false;
    this.acceptedAt.push(now);
    return true;
  }
}

export function canUsePeerCallFallback(memberCount: number) {
  return Number.isInteger(memberCount)
    && memberCount >= 2
    && memberCount <= NETWORK_CAPACITY.peerFallbackParticipants;
}
