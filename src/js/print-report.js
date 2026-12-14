function printTable(headers,rows){return `<table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(value=>`<td>${value}</td>`).join('')}</tr>`).join('')}</tbody></table>`;}
function printCutBar(pattern, prefix="cut-hatch"){
  const width=680,height=42,total=pattern.length;let x=0;
  const hatchId=`${prefix}-${pattern.id.replace(/[^a-zA-Z0-9_-]/g,'')}`;
  const hatchPaths=['M0 8L8 0','M0 0L8 8','M0 8L8 0M0 0L8 8'];
  const hatchTypes=new Map([...new Set(pattern.cuts)].map((length,index)=>[length,index%hatchPaths.length]));
  const hatchDefs=hatchPaths.map((path,index)=>`<pattern id="${hatchId}-${index}" patternUnits="userSpaceOnUse" width="8" height="8"><rect width="8" height="8" fill="white"/><path d="${path}" stroke="#aaa" stroke-width="1"/></pattern>`).join('');
  const kerf=Math.max(0,total-pattern.cuts.reduce((s,l)=>s+l,0)-pattern.remaining-(pattern.tailKerf||0)-(pattern.allowance||0))/Math.max(1,pattern.cuts.length-1);
  const segments=pattern.cuts.map((length,index)=>{const gap=index?width*kerf/total:0;const gapRect=gap?`<rect x="${x}" y="1" width="${gap}" height="${height-2}" fill="black"/>`:'';x+=gap;const w=width*length/total,rect=`<rect x="${x}" y="1" width="${w}" height="${height-2}" fill="url(#${hatchId}-${hatchTypes.get(length)})" stroke="black" stroke-width="1"/>${w>48?`<text x="${x+w/2}" y="26" text-anchor="middle" font-size="13" font-weight="bold" fill="black" stroke="white" stroke-width="3" paint-order="stroke">${mm(length)}</text>`:''}`;x+=w;return gapRect+rect;}).join('');
  const tailWidth=width*(pattern.tailKerf||0)/total;
  const tail=tailWidth?`<rect x="${x}" y="1" width="${tailWidth}" height="${height-2}" fill="black"/>`:'';
  x+=tailWidth;
  // Allowance is consumed material, not a reusable offcut: draw it apart from the remainder.
  const allowanceWidth=width*(pattern.allowance||0)/total;
  const allowance=allowanceWidth?`<rect x="${x}" y="1" width="${allowanceWidth}" height="${height-2}" fill="#d9d9d9" stroke="black" stroke-width="1"><title>Dự phòng ${mm(pattern.allowance)} mm</title></rect>`:'';
  x+=allowanceWidth;
  return `<svg class="print-bar" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sơ đồ ${pattern.id}"><defs>${hatchDefs}</defs>${segments}${tail}${allowance}${x<width?`<rect x="${x}" y="1" width="${width-x}" height="${height-2}" fill="white" stroke="black" stroke-dasharray="3 3"/>`:''}</svg>`;
}
function buildPrintReport(result,items){
  const input=new Map();(result.inputItems||items).forEach(i=>input.set(i.length,(input.get(i.length)||0)+i.quantity));
  const patternsByLength=new Map();
  for(const pattern of result.patterns)for(const length of new Set(pattern.cuts)){
    if(!patternsByLength.has(length))patternsByLength.set(length,[]);
    patternsByLength.get(length).push(pattern.id);
  }
  const date=new Date().toLocaleString('vi-VN'),mode={custom:'Đặt phôi theo mẫu ghép',fixed:'Phôi cố định',standard:'Phôi theo khoảng'}[result.config.stockMode];
  const warnings=result.warnings.filter(w=>w.patternId);
  return `<header class="print-title"><div><h1>PHIẾU SẢN XUẤT & CẮT THANH</h1><p>GopKichThuoc · ${date}</p></div><div>${mode}<br><strong>Đơn vị: mm</strong></div></header>
  <div class="print-totals"><span>Chi tiết: <b>${result.totalItems}</b></span><span>Mẫu cắt: <b>${result.patterns.length}</b></span><span>Phôi mới: <b>${result.newStocks} thanh</b></span><span>Dư: <b>${mm(result.totalWaste)} mm</b></span></div>
  <h2>1. KÍCH THƯỚC KHÁCH YÊU CẦU</h2>${printTable(['STT','Chiều dài (mm)','Số lượng chi tiết','Tổng dài (m)','Mã mẫu cắt'],[...[...input].sort((a,b)=>b[0]-a[0]).map(([l,q],i)=>[i+1,mm(l),q,mm(l*q/1000),(patternsByLength.get(l)||[]).join(', ')]),['','TỔNG',result.totalItems,mm(result.totalUsed/1000),'']]).replace('<table>','<table class="print-request-table">')}
  <h2>2. ĐẶT PHÔI NHÀ MÁY</h2>${printTable(['Chiều dài phôi (mm)','Số thanh','Mã mẫu cắt'],result.summary.filter(s=>!s.isExisting).sort((a,b)=>a.length-b.length).map(s=>[mm(s.length),s.quantity,result.patterns.filter(p=>!p.isExisting&&p.length===s.length).map(p=>p.id).join(', ')]))}
  ${result.summary.some(s=>s.isExisting)?`<h3>Thanh lấy từ tồn kho</h3>${printTable(['Chiều dài (mm)','Số thanh'],result.summary.filter(s=>s.isExisting).map(s=>[mm(s.length),s.quantity]))}`:''}
  <p class="print-config">Mạch cưa (giữa các đoạn và khi tách phần dư): <b>${mm(result.config.kerf)} mm</b>. Dự phòng/phôi mới: <b>${mm(result.config.stockMode==='standard'?0:result.config.endAllowance||0)} mm</b>. Ngưỡng cảnh báo dư: <b>${mm(result.config.maxWaste)} mm/thanh</b>.</p>
  ${warnings.length?`<h3>Các mẫu cần kiểm tra đoạn dư</h3>${printTable(['Mẫu','Số thanh','Dư / thanh (mm)','Dư (% phôi)'],warnings.map(w=>[w.patternId,w.count,mm(w.remaining),w.percent.toFixed(1)+'%']))}`:'<p>Không có mẫu vượt ngưỡng cảnh báo dư.</p>'}
  <section class="print-patterns"><h2>3. HƯỚNG DẪN CẮT TẠI CÔNG TRÌNH</h2>
  ${result.patterns.map(p=>`<article class="print-pattern"><div class="print-pattern-title"><h3>${p.id} · PHÔI ${mm(p.length)} mm</h3><strong>LẶP ${p.count} THANH</strong></div><div class="print-pattern-info"><p class="print-recipe">${patternRecipe(p.cuts).map(([l,n])=>`${mm(l)} mm × ${n}`).join(' + ')}</p><div class="print-pattern-remainder">Dư / thanh: <b>${mm(p.remaining)} mm</b></div></div>${printCutBar(p)}</article>`).join('')}</section>`;
}
App.prototype.preparePrintReport=function(){
  const target=document.getElementById('printReport');
  target.innerHTML=this.currentResult?buildPrintReport(this.currentResult,this.items):'<h1>Chưa có phiếu cắt</h1><p>Hãy tạo phương án cắt trước khi in.</p>';
};
App.prototype.printResults=function(){if(!this.currentResult){this.notify('Tạo phương án cắt trước khi in.',true);return;}this.preparePrintReport();window.print();};
const setupPrintReport=App.prototype.setupEventListeners;
App.prototype.setupEventListeners=function(){setupPrintReport.call(this);window.addEventListener('beforeprint',()=>this.preparePrintReport());};
