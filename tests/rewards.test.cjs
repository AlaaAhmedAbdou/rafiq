"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function rig() {
  const storage = new Map();
  let now, fail = false, seq = 0;
  class Clock extends Date {
    constructor(...a) { super(...(a.length ? a : [now])); }
    static now() { return now; }
  }
  const context = vm.createContext({ Date: Clock, Intl, localStorage: {
    getItem: k => storage.get(k) ?? null,
    setItem: (k,v) => { if (fail) throw Error("write unavailable"); storage.set(k,v); },
    removeItem: k => storage.delete(k)
  }});
  for (const name of ["store.js", "kids-store.js", "points-store.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", name), "utf8"), context);
  }
  const K = context.RafiqKids, P = context.RafiqPoints, S = context.RafiqStore;
  function at(y, m, d, h = 12, mm = 0) { return new Date(y, m-1, d, h, mm).toISOString(); }
  function set(y, m, d, h = 12, mm = 0) { now = Date.parse(at(y,m,d,h,mm)); }
  set(2026,12,1,12);
  function kid(name = "طفل تجريبي") { return K.addKid(name).id; }
  function add(id, total, stamp, attrs = {}) {
    const doc = K.getKid(id);
    doc.points ||= {log:[], claims:[]};
    const entry = {id:"fixture-"+ ++seq, itemId:"activity", kind:"action", at:stamp, status:"approved", total, ...attrs};
    doc.points.log.push(entry); assert.equal(K.saveKid(doc), true);
    return entry;
  }
  return { K,P,S, at,set,kid,add, fail: v => { fail = v; } };
}

test("December claim: trusts stored November score, not amount, and repeats are no-ops", () => {
  const {P,kid,at,add} = rig(), id = kid();
  add(id, 900, at(2026,11,30));
  assert.equal(P.claimRolloverBonus(id, 500, "spoof"), null);
  assert.equal(P.claimRolloverBonus(id, "2026-10"), null);
  assert.equal(P.claimRolloverBonus(id, "2026-12"), null);
  assert.equal(P.rolloverOffer(id).bonus,100);
  const c=P.claimRolloverBonus(id,"2026-11");
  assert.deepEqual([c.sourceMonth,c.creditMonth,c.total],["2026-11","2026-12",100]);
  assert.equal(P.claimRolloverBonus(id,"2026-11"),null);
  assert.equal(P.rolloverOffer(id).claimed,true);
  assert.equal(P.balance(id).points,1000);
  assert.equal(P.monthlyTier(id).points,0);
  assert.equal(P.claimRolloverBonus("missing","2026-11"),null);
});

test("configured day boundary, December to January, stale button and independent profiles", () => {
  const {P,S,kid,at,add,set}=rig(), a=kid(), b=kid();
  S.saveSettings({dayStart:4});
  for(const id of [a,b]) {
    add(id,700,at(2026,11,30));
    add(id,1299,at(2026,12,15));
  }
  set(2027,1,1,3,59);
  assert.equal(P.rolloverOffer(a).sourceMonth,"2026-11");
  assert.equal(P.claimRolloverBonus(a,"2026-11").total,100);
  set(2027,1,1,4,0);
  assert.equal(P.claimRolloverBonus(a,"2026-11"),null);
  assert.equal(P.rolloverOffer(a).sourceMonth,"2026-12");
  assert.equal(P.claimRolloverBonus(a,"2026-12").total,200);
  assert.equal(P.rolloverOffer(b).eligible,true);
  assert.equal(P.claimRolloverBonus(b,"2026-12").total,200);
  assert.equal(P.monthlyTier(a).points,0);
});

test("every reward tier agrees at its lower and upper boundaries", () => {
  const {P}=rig();
  const tiers=[[0,499,0],[500,699,0],[700,999,100],[1000,1299,200],[1300,1599,300],[1600,1999,400],[2000,2499,500],[2500,50000,500]];
  assert.equal(P.REWARD_TIERS.length,8);
  tiers.forEach(([min,max,bonus],i)=>{
    for(const pts of [min,max]) {
      const r=P.tierFor(pts);
      assert.equal(r.current.id,"t"+i);
      assert.equal(r.current.rollover,bonus);
    }
    assert.equal(P.tierFor(min).next?.id,i<7?"t"+(i+1):undefined);
  });
  for(const v of [-1,NaN,Infinity]) assert.equal(P.tierFor(v).current.id,"t0");
  assert.equal(P.tierFor(699.9).current.id,"t1");
});

test("month progress includes dated approved tasks, excludes older/pending/notes/rollover and is not reduced by spending",()=>{
  const {K,P,kid,at,add,set}=rig(), id=kid();
  set(2026,12,22);
  add(id,5000,at(2026,10,30));
  add(id,680,at(2026,11,30));
  add(id,999,at(2026,11,30),{status:"pending"});
  add(id,999,at(2026,11,30),{kind:"note"});
  add(id,500,at(2026,11,1),{itemId:"rollover",sourceMonth:"2026-10"});
  add(id,500,at(2026,12,15));
  const doc=K.getKid(id);
  doc.tasks.push({id:"old-task",points:20,checks:{
    "2026-11-26":{done:true,approved:true},
    "2026-11-27":{done:true,approved:false},
    "2026-10-26":{done:true,approved:true}
  }});
  K.saveKid(doc);
  const reward=P.addReward({name:"جائزة اختبار",cost:5500});
  const claim=P.addClaim(id,reward.id);
  assert.equal(P.approveClaim(id,claim.id).status,"approved");
  assert.equal(P.monthlyTier(id).points,500);
  assert.equal(P.rolloverOffer(id).earned,700);
  assert.equal(P.rolloverOffer(id).bonus,100);
});

test("existing legacy bonuses and balance remain unchanged and block claiming the same credit month",()=>{
  const {K,P,kid,at,add}=rig(), id=kid();
  add(id,900,at(2026,11,15));
  add(id,100,at(2026,12,1,8),{itemId:"rollover"});
  add(id,200,at(2026,12,1,9),{itemId:"rollover"});
  const before=JSON.stringify(K.getKid(id));
  assert.equal(P.balance(id).points,1200);
  assert.equal(P.rolloverOffer(id).claimed,true);
  assert.equal(P.claimRolloverBonus(id,"2026-11"),null);
  assert.equal(JSON.stringify(K.getKid(id)),before);
  const parsed=K.parseImport(JSON.stringify(K.payload(id,"points")));
  assert.equal(parsed.ok,true);
  const copy=kid("ملف تجريبي تاني");
  K.applyImport(parsed.payload,copy);
  assert.equal(P.balance(copy).points,1200);
  assert.equal(P.claimRolloverBonus(copy,"2026-11"),null);
});

test("paid-month marker survives removing its entry and export/import",()=>{
  const {K,P,kid,at,add}=rig(), id=kid();
  add(id,900,at(2026,11,28));
  const c=P.claimRolloverBonus(id,"2026-11");
  assert.equal(P.removeEntry(id,c.id).entry.id,c.id);
  assert.equal(P.claimRolloverBonus(id,"2026-11"),null);
  const parsed=K.parseImport(JSON.stringify(K.payload(id,"points")));
  const copy=kid();
  K.applyImport(parsed.payload,copy);
  assert.equal(P.balance(copy).points,900);
  assert.equal(P.rolloverOffer(copy).claimed,true);
  assert.equal(P.claimRolloverBonus(copy,"2026-11"),null);
});

test("repeat import deduplicates new rollover rows and retains long old records",()=>{
  const {K,P,kid,at,add}=rig(), id=kid(), other=kid();
  let doc=K.getKid(id);
  doc.points={claims:[],log:Array.from({length:401},(_,i)=>({
    id:"historic-"+i,itemId:"activity",status:"approved",kind:"action",total:1,at:at(2026,11,17)
  }))};
  K.saveKid(doc);
  add(id,299,at(2026,11,27));
  assert.equal(P.claimRolloverBonus(id,"2026-11").total,100);
  const importResult=K.parseImport(JSON.stringify(K.payload(id,"points")));
  assert.equal(importResult.ok,true);
  const payload=importResult.payload;
  K.applyImport(payload,other);
  K.applyImport(payload,other);
  assert.equal(P.kidLog(other).log.length,403);
  assert.equal(P.balance(other).points,800);
  assert.equal(P.claimRolloverBonus(other,"2026-11"),null);
  P.addNoteEntry(other,"ملاحظة اختبار");
  assert.equal(P.kidLog(other).log.length,404);
  assert.equal(P.balance(other).points,800);
});

test("approval spends once, rejection cannot undo approved spending, price is locked and balance rechecked",()=>{
  const {P,kid,at,add}=rig(), id=kid();
  add(id,1000,at(2026,11,27));
  const r=P.addReward({name:"جائزة",cost:700});
  const a=P.addClaim(id,r.id), b=P.addClaim(id,r.id);
  assert.equal(P.balance(id).points,1000);
  P.updateReward(r.id,{cost:850});
  assert.equal(P.approveClaim(id,a.id).cost,700);
  assert.equal(P.balance(id).points,300);
  assert.equal(P.approveClaim(id,a.id),null);
  assert.equal(P.rejectClaim(id,a.id),null);
  assert.ok(P.approveClaim(id,b.id).error);
  assert.equal(P.rejectClaim(id,b.id).status,"rejected");
  assert.equal(P.rejectClaim(id,b.id),null);
  assert.equal(P.approveClaim(id,b.id),null);
  assert.ok(P.addClaim(id,r.id).error);
  assert.equal(P.balance(id).spent,700);
});

test("unsuccessful persistence does not report a grant or a reward approval",()=>{
  const {K,P,kid,at,add,fail}=rig(), id=kid();
  add(id,900,at(2026,11,27));
  const reward=P.addReward({name:"جائزة",cost:700}), c=P.addClaim(id,reward.id);
  const before=JSON.stringify(K.getKid(id));
  fail(true);
  assert.equal(P.claimRolloverBonus(id,"2026-11"),null);
  assert.equal(P.approveClaim(id,c.id),null);
  assert.equal(JSON.stringify(K.getKid(id)),before);
  fail(false);
  assert.equal(P.claimRolloverBonus(id,"2026-11").total,100);
  assert.equal(P.approveClaim(id,c.id).status,"approved");
});

test("no bonus under the threshold, no two-month backclaim, and undo restoration is idempotent",()=>{
  const {P,kid,at,add,set}=rig(), id=kid();
  add(id,699,at(2026,11,27));
  assert.equal(P.claimRolloverBonus(id,"2026-11"),null);
  add(id,1,at(2026,11,27));
  const c=P.claimRolloverBonus(id,"2026-11");
  assert.equal(c.total,100);
  const removed=P.removeEntry(id,c.id);
  assert.equal(P.restoreEntry(id,removed.entry,removed.index),true);
  assert.equal(P.restoreEntry(id,removed.entry,removed.index),false);
  assert.equal(P.balance(id).points,800);
  set(2027,2,1);
  assert.equal(P.rolloverOffer(id).sourceMonth,"2027-01");
  assert.equal(P.claimRolloverBonus(id,"2026-11"),null);
  assert.equal(P.claimRolloverBonus(id,"2027-01"),null);
});
