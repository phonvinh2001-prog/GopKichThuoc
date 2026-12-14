const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={window:{},document:{addEventListener(){}},console};vm.createContext(ctx);
for(const f of ['optimizer','storage','export','app','production','custom-stock'])vm.runInContext(fs.readFileSync(`src/js/${f}.js`,'utf8'),ctx);
vm.runInContext(fs.readFileSync('src/js/results-view.js','utf8').split('\n')[0].replace('const mm','this.mm'),ctx);
vm.runInContext(fs.readFileSync('src/js/print-report.js','utf8').split('function buildPrintReport')[0]+';this.printCutBar=printCutBar;',ctx);
vm.runInContext(fs.readFileSync('src/js/site-plan.js','utf8').split('(() =>')[0]+';this.readSitePlan=readSitePlan;',ctx);
const optimize=(items,c)=>vm.runInContext(`new CuttingOptimizer().optimize(${JSON.stringify(items)},${JSON.stringify({kerf:5,maxWaste:500,maxTypes:2,productionMode:'simple',...c})})`,ctx);
const exportPlan=r=>JSON.parse(JSON.stringify({format:'GopKichThuoc/1',createdAt:new Date().toISOString(),kerf:r.config.kerf,
  patterns:r.patterns.map(({id,length,count,cuts,remaining,isExisting,allowance=0,tailKerf})=>({id,length,count,cuts,remaining,isExisting,allowance,tailKerf}))}));

// Print bar: allowance is drawn on its own; the dashed remainder matches the printed remainder.
const fixed=optimize([{length:2000,quantity:2}],{stockMode:'fixed',fixedLength:6000,endAllowance:50});
const bar=ctx.printCutBar(fixed.patterns[0]);
assert.match(bar,/fill="#d9d9d9"/);
const dashed=Number(bar.match(/width="([\d.]+)"[^>]*stroke-dasharray/)[1]);
assert(Math.abs(dashed-680*fixed.patterns[0].remaining/6000)<1e-6);
assert.doesNotMatch(ctx.printCutBar(optimize([{length:2000,quantity:2}],{stockMode:'fixed',fixedLength:6000}).patterns[0]),/#d9d9d9/);

// Round trip in all three stock modes, including decimals, allowance and rounding.
for(const r of [fixed,
  optimize([{length:1234.5,quantity:37},{length:2875,quantity:21},{length:640,quantity:55}],{stockMode:'custom',minLength:3000,maxLength:6000,kerf:4,endAllowance:20,orderIncrement:50}),
  optimize([{length:2100,quantity:20},{length:1650,quantity:15},{length:800,quantity:12}],{stockMode:'standard',minLength:3500,maxLength:6000,stepSize:100})])
  assert.equal(ctx.readSitePlan(exportPlan(r)).length,r.patterns.length);

// A bar that cannot close with the declared kerf is rejected.
const bad={format:'GopKichThuoc/1',kerf:5,patterns:[{id:'A01',length:6000,count:1,cuts:[2000,2000,2000],remaining:0,isExisting:false,allowance:0,tailKerf:0}]};
assert.throws(()=>ctx.readSitePlan(bad));
assert.throws(()=>ctx.readSitePlan({...bad,patterns:[{...bad.patterns[0],cuts:[2000,2000],remaining:1985,tailKerf:10}]}));
assert.throws(()=>ctx.readSitePlan({...bad,kerf:-1}));
assert.throws(()=>ctx.readSitePlan({...bad,kerf:'5'}));
// Files from the previous build (no kerf) still open with the lenient check.
const {kerf,...legacy}=bad;assert.equal(ctx.readSitePlan(legacy).length,1);
console.log('PASS: print allowance segment, site plan round trip in 3 modes, kerf closure, legacy files');
