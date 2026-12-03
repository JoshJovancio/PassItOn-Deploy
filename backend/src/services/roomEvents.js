import { EventEmitter } from "node:events";

const emitter = new EventEmitter();

/**
 * Lightweight internal event bus used to notify connected WebSocket
 * Transaction Rooms when a transaction transitions to a closed state.
 */
export const roomEvents = {
  emitRoomClosed({ transactionId, status, roomClosedAt }) {
    emitter.emit("room_closed", { transactionId, status, roomClosedAt });
  },

  onRoomClosed(listener) {
    emitter.on("room_closed", listener);
    return () => emitter.off("room_closed", listener);
  },
};
