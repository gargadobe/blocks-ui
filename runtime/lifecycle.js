const cleanups = new WeakMap();

export function registerCleanup(block, callback) {
  cleanups.set(block, callback);
}

export function destroyBlock(block) {
  cleanups.get(block)?.();
  cleanups.delete(block);
  delete block.dataset.blockStatus;
}
