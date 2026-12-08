import { transactionsRepository } from "../modules/transactions/transactions.repository.js";
import { roomEvents } from "../services/roomEvents.js";

const DEFAULT_INTERVAL_MS = 5 * 60 * 1000; // Check every 5 minutes
let timer = null;

/**
 * Finds all COMPLETION_PENDING transactions whose 48-hour confirmation window
 * has elapsed without dispute and marks them COMPLETED.
 */
export const processExpiredCompletionPendingTransactions = async (
  now = new Date(),
) => {
  const expired =
    await transactionsRepository.findExpiredCompletionPending(now);
  const completedIds = [];

  for (const tx of expired) {
    try {
      const updated = await transactionsRepository.autoCompleteOne(tx);
      if (updated) {
        completedIds.push(updated.id);
        roomEvents.emitRoomClosed({
          transactionId: updated.id,
          status: updated.status,
          roomClosedAt: updated.roomClosedAt,
        });
      }
    } catch (error) {
      console.error(
        `[AutoCompleteJob] Failed to auto-complete transaction ${tx.id}:`,
        error,
      );
    }
  }

  return completedIds;
};

export const startAutoCompleteJob = (intervalMs = DEFAULT_INTERVAL_MS) => {
  if (timer) return;

  const run = async () => {
    try {
      const completedIds = await processExpiredCompletionPendingTransactions();
      if (completedIds.length > 0) {
        console.log(
          `[AutoCompleteJob] Auto-completed ${completedIds.length} transaction(s)`,
        );
      }
    } catch (error) {
      console.error("[AutoCompleteJob] Sweep failed:", error);
    }
  };

  timer = setInterval(() => {
    void run();
  }, intervalMs);
  timer.unref();
};

export const stopAutoCompleteJob = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
};
