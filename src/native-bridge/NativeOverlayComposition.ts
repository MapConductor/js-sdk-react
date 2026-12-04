import { TileActivity } from '@mapconductor/js-sdk-core';
import { notifyOverlaysDelivered } from '../AddProgress';
import type { NativeOverlayBatchPayload, NativeOverlayKind } from './NativeOverlayBatch';

/**
 * The `sequence` native acknowledges a commit with, once it has handed the
 * whole set to the map controller.
 */
export const OVERLAY_COMPOSITION_COMMITTED = -1;

/**
 * Sends one kind of overlay (circles, polylines, ...) to native with the
 * marker composition protocol: begin → batches, each waiting for its ACK →
 * commit. See `NativeOverlayBatch.ts` for the wire format.
 *
 * A new composition bumps the generation, which abandons the one in flight:
 * its remaining batches are not sent and native ignores what it already
 * buffered for the old generation. Updates to single overlays that arrive
 * while a composition is pending or in flight wait for its commit, because
 * native only knows the overlays a commit handed over.
 *
 * For a collection's onAddStart / onAddProgress / onAddEnd, each acknowledged
 * batch counts as delivered (`notifyOverlaysDelivered`) and {@link activity}
 * is busy from begin until native acknowledges the commit, the way a web
 * tiler is busy while it draws.
 */
export class NativeOverlayCompositionChannel<S extends { id: string }> {
  private generation = 0;
  private active: number | null = null;
  private pending: S[] | null = null;
  private ack: BatchAck | null = null;
  private readonly pendingUpdates = new Set<string>();
  private busy = false;
  /** Busy while a composition is on its way to native; see `overlayTileActivity`. */
  readonly activity = new TileActivity();

  constructor(
    private readonly kind: NativeOverlayKind,
    private readonly options: {
      dispatch: (command: string, args: unknown[]) => void;
      /** Splits one composition into batches (cheap: references only). */
      split: (states: S[]) => S[][];
      /** Encodes one batch, right before it is sent. */
      encodeBatch: (batch: S[]) => NativeOverlayBatchPayload;
      sendUpdate: (state: S) => void;
      states: Map<string, S>;
      isMapLoaded: () => boolean;
    }
  ) {}

  compose(data: S[]): Promise<void> {
    const generation = this.restart();
    this.pending = data;
    return this.start(generation);
  }

  update(state: S): void {
    if (!this.options.isMapLoaded()) {
      // Native has nothing yet: the next start sends every state we hold.
      this.pending = Array.from(this.options.states.values());
      return;
    }
    if (this.pending !== null || this.active !== null) {
      this.pendingUpdates.add(state.id);
      return;
    }
    this.options.sendUpdate(state);
  }

  /** Called once the native map has loaded. */
  onMapLoaded(): void {
    void this.start(this.generation);
  }

  onAck(generation: number, sequence: number): void {
    const ack = this.ack;
    if (!ack || ack.generation !== generation || ack.sequence !== sequence) return;
    clearTimeout(ack.timeout);
    this.ack = null;
    ack.resolve(true);
  }

  /** Drops whatever is pending or in flight (clearOverlays / destroy). */
  cancel(): void {
    this.restart();
    this.pendingUpdates.clear();
  }

  private restart(): number {
    this.generation++;
    this.active = null;
    this.pending = null;
    this.cancelAck();
    this.setBusy(false);
    return this.generation;
  }

  private setBusy(busy: boolean): void {
    if (busy === this.busy) return;
    this.busy = busy;
    if (busy) this.activity.begin();
    else this.activity.end();
  }

  private async start(generation: number): Promise<void> {
    if (!this.options.isMapLoaded() || generation !== this.generation) return;
    const data = this.pending;
    if (!data) return;
    this.pending = null;
    this.active = generation;
    this.setBusy(true);
    const { dispatch } = this.options;
    dispatch('beginOverlayComposition', [this.kind, generation]);

    const batches = this.options.split(data);
    for (let sequence = 0; sequence < batches.length; sequence++) {
      if (generation !== this.generation) return;
      const payload = this.options.encodeBatch(batches[sequence]);
      const ack = this.waitForAck(generation, sequence);
      dispatch('appendOverlayComposition', [this.kind, generation, sequence, payload]);
      if (!(await ack)) return;
      notifyOverlaysDelivered(batches[sequence]);
    }

    if (generation !== this.generation) return;
    const committed = this.waitForAck(generation, OVERLAY_COMPOSITION_COMMITTED);
    dispatch('commitOverlayComposition', [this.kind, generation]);
    this.active = null;
    this.flushPendingUpdates();
    // Not busy any more on a timeout either: the set is native's from here.
    await committed;
    if (generation === this.generation) this.setBusy(false);
  }

  private flushPendingUpdates(): void {
    this.pendingUpdates.forEach((id) => {
      const state = this.options.states.get(id);
      if (state) this.options.sendUpdate(state);
    });
    this.pendingUpdates.clear();
  }

  private waitForAck(generation: number, sequence: number): Promise<boolean> {
    this.cancelAck();
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        if (this.ack?.generation !== generation) return;
        this.ack = null;
        resolve(false);
      }, BATCH_ACK_TIMEOUT_MS);
      this.ack = { generation, sequence, timeout, resolve };
    });
  }

  private cancelAck(): void {
    const ack = this.ack;
    if (!ack) return;
    clearTimeout(ack.timeout);
    this.ack = null;
    ack.resolve(false);
  }
}

/** Same as the marker composition's ACK timeout. */
const BATCH_ACK_TIMEOUT_MS = 30_000;

interface BatchAck {
  generation: number;
  sequence: number;
  timeout: ReturnType<typeof setTimeout>;
  resolve: (processed: boolean) => void;
}
