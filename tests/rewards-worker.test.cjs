"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

test("worker precaches the rewards update and only clears earlier Rafiq caches", async () => {
  const events = {}, deleted = [], cached = [];
  let claimed = false;
  const cache = { addAll: files => { cached.push(...files); } };
  const caches = {
    open: async name => { assert.equal(name, "rafiq-v62"); return cache; },
    keys: async () => ["rafiq-v60", "rafiq-v61", "rafiq-v62", "alwird-v97", "alwird-v98", "other-app"],
    delete: async key => { deleted.push(key); }
  };
  const self = {
    addEventListener: (name, fn) => { events[name] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => { claimed = true; } }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../sw.js"), "utf8"), {self,caches});
  const run = async name => { let done; events[name]({waitUntil: p => { done = p; }}); await done; };
  await run("install");
  assert(cached.includes("./js/points-store.js"));
  assert(cached.includes("./js/points.js"));
  await run("activate");
  assert.deepEqual(deleted, ["rafiq-v60", "rafiq-v61"]);
  assert.equal(claimed, true);
});
