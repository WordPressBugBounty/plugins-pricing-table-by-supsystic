/**
 * Pricing Tables builder — history (Undo / Redo).
 *
 * Small command records, never copies of the whole table:
 *   { label, undo(), redo(), mergeKey?, state? }
 * - push() records a change that is already done; with the same mergeKey within MERGE_MS the last record grows
 *   instead (typing, dragging a slider);
 * - group(label, fn) records several changes as one step (a plan added with its rows and switch values);
 * - skip(fn) runs changes that must not be recorded (loading, view-only work);
 * - state: the switch option the change was made in; before undo/redo the host is asked to show that option again
 *   (hooks.beforeApply), so a change is always undone where it was made;
 * - the history survives Save: markSaved() only remembers where the saved table is, dirty() compares with it.
 *
 * window.PtsHistory = function (opts) → history object
 */
(function (root) {
  'use strict';

  var MERGE_MS = 1200;

  function History(opts) {
    opts = opts || {};
    this.limit = Math.max(200, opts.limit || 300);
    this.hooks = opts.hooks || {};
    this.undoStack = [];
    this.redoStack = [];
    this.savedAt = 0; // length of undoStack when saved, -1 = the saved state is no longer reachable
    this.dropped = 0; // records dropped at the bottom because of the limit
    this._skip = 0;
    this._group = null;
    this._listeners = [];
  }
  History.prototype.on = function (fn) {
    this._listeners.push(fn);
    return this;
  };
  History.prototype._emit = function (what) {
    for (var i = 0; i < this._listeners.length; i++) {
      try {
        this._listeners[i](what, this);
      } catch (e) {
        if (root.console) root.console.error(e);
      }
    }
  };
  History.prototype.skip = function (fn) {
    this._skip++;
    try {
      return fn();
    } finally {
      this._skip--;
    }
  };
  History.prototype.recording = function () {
    return this._skip === 0;
  };

  /** Record a change that is already applied. Returns the record (merged or new), or null when not recorded. */
  History.prototype.push = function (cmd) {
    if (this._skip) return null;
    if (!cmd || typeof cmd.undo !== 'function' || typeof cmd.redo !== 'function') throw new Error('PtsHistory: a record needs undo() and redo()');
    cmd.t = Date.now();
    if (this._group) {
      this._group.items.push(cmd);
      return cmd;
    }
    var last = this.undoStack[this.undoStack.length - 1];
    if (cmd.mergeKey && last && last.mergeKey === cmd.mergeKey && !this.redoStack.length && cmd.t - last.t < MERGE_MS && this.savedAt !== this.undoStack.length && typeof last.merge === 'function') {
      last.merge(cmd);
      last.t = cmd.t;
      this._emit('merge');
      return last;
    }
    this.undoStack.push(cmd);
    if (this.redoStack.length) {
      // the saved state was among the redo records: it cannot come back
      if (this.savedAt > this.undoStack.length - 1) this.savedAt = -1;
      this.redoStack = [];
    }
    if (this.undoStack.length > this.limit) {
      this.undoStack.shift();
      this.dropped++;
      if (this.savedAt > 0) this.savedAt--;
      else if (this.savedAt === 0) this.savedAt = -1;
    }
    this._emit('push');
    return cmd;
  };

  /** Several changes as one step. fn may return false to cancel (nothing recorded, changes stay). */
  History.prototype.group = function (label, fn, extra) {
    if (this._skip) return fn();
    if (this._group) return fn(); // nested: part of the outer group
    var g = (this._group = { items: [] });
    var res;
    try {
      res = fn();
    } finally {
      this._group = null;
    }
    if (res === false || !g.items.length) return res;
    var items = g.items;
    var rec = {
      label: label,
      state: items[0].state,
      items: items,
      undo: function () {
        for (var i = items.length - 1; i >= 0; i--) items[i].undo();
      },
      redo: function () {
        for (var i = 0; i < items.length; i++) items[i].redo();
      },
    };
    if (extra) for (var k in extra) rec[k] = extra[k];
    this.push(rec);
    return res;
  };

  History.prototype._apply = function (cmd, dir) {
    var self = this;
    if (this.hooks.beforeApply) this.hooks.beforeApply(cmd, dir);
    this.skip(function () {
      cmd[dir]();
    });
    if (this.hooks.afterApply) this.hooks.afterApply(cmd, dir);
    self._emit(dir);
  };
  History.prototype.undo = function () {
    var cmd = this.undoStack.pop();
    if (!cmd) return null;
    this.redoStack.push(cmd);
    this._apply(cmd, 'undo');
    return cmd;
  };
  History.prototype.redo = function () {
    var cmd = this.redoStack.pop();
    if (!cmd) return null;
    this.undoStack.push(cmd);
    this._apply(cmd, 'redo');
    return cmd;
  };
  /** Go to a point of the list: n = number of records that stay done. */
  History.prototype.goTo = function (n) {
    while (this.undoStack.length > n && this.undoStack.length) this.undo();
    while (this.undoStack.length < n && this.redoStack.length) this.redo();
  };
  History.prototype.canUndo = function () {
    return this.undoStack.length > 0;
  };
  History.prototype.canRedo = function () {
    return this.redoStack.length > 0;
  };
  History.prototype.markSaved = function () {
    this.savedAt = this.undoStack.length;
    this._emit('saved');
  };
  History.prototype.dirty = function () {
    return this.savedAt !== this.undoStack.length;
  };
  /** The list for the history panel: done records first (oldest first), then the ones that can be redone. */
  History.prototype.list = function () {
    var self = this;
    return this.undoStack
      .map(function (c, i) {
        return { label: c.label, state: c.state || null, done: true, saved: i + 1 === self.savedAt, index: i + 1 };
      })
      .concat(
        this.redoStack
          .slice()
          .reverse()
          .map(function (c, i) {
            return { label: c.label, state: c.state || null, done: false, index: self.undoStack.length + i + 1 };
          }),
      );
  };
  History.prototype.clear = function () {
    this.undoStack = [];
    this.redoStack = [];
    this.savedAt = 0;
    this._emit('clear');
  };

  root.PtsHistory = function (opts) {
    return new History(opts);
  };
  root.PtsHistory.MERGE_MS = MERGE_MS;
})(window);
