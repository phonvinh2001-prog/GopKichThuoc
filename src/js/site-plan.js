// A published plan is a read-only snapshot of the workshop's selected recipes.
function readSitePlan(data) {
  const fail = () => { throw new Error('Tệp phương án không hợp lệ hoặc không được hỗ trợ.'); };
  if (data?.format !== 'GopKichThuoc/1' || !Array.isArray(data.patterns) ||
      !data.patterns.length || data.patterns.length > 20000) fail();
  // Files from older builds carry no kerf; they keep the lenient length check.
  const kerf = data.kerf;
  if (kerf !== undefined && !(Number.isFinite(kerf) && kerf >= 0)) fail();
  const ids = new Set();
  let pieces = 0;
  for (const p of data.patterns) {
    if (!p || typeof p.id !== 'string' || !/^A\d+$/.test(p.id) || ids.has(p.id) ||
        typeof p.isExisting !== 'boolean' || !Array.isArray(p.cuts) || !p.cuts.length ||
        !Number.isSafeInteger(p.count) || p.count < 1 ||
        ![p.length,p.remaining,p.allowance,p.tailKerf].every(n=>Number.isFinite(n)&&n>=0) ||
        !p.cuts.every(n=>Number.isFinite(n)&&n>0)) fail();
    pieces += p.count * p.cuts.length;
    const used = p.cuts.reduce((sum,n)=>sum+n,0)+p.remaining+p.allowance+p.tailKerf;
    if (pieces > 20000 || used > p.length+1e-7) fail();
    // Every bar must close exactly: cuts + kerf between cuts + tail kerf + allowance + remainder.
    if (kerf !== undefined && (p.tailKerf > kerf+1e-7 ||
        Math.abs(used+(p.cuts.length-1)*kerf-p.length) > 1e-4)) fail();
    ids.add(p.id);
  }
  return data.patterns;
}

(() => {
  const byId = id => document.getElementById(id);
  const viewer = byId('siteViewer'), search = byId('siteSearch'), fileInput = byId('siteFile');
  let patterns = [];

  byId('saveSitePlan').onclick = () => {
    if (!app.currentResult) return;
    const rows = app.currentResult.patterns.map(({id,length,count,cuts,remaining,isExisting,allowance=0,tailKerf}) =>
      ({id,length,count,cuts,remaining,isExisting,allowance,tailKerf}));
    const payload = JSON.stringify({format:'GopKichThuoc/1',createdAt:new Date().toISOString(),
      kerf:app.currentResult.config.kerf,patterns:rows});
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([payload],{type:'application/json'}));
    link.download = 'Phuong-an-cat-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };

  function showMatches() {
    const query = search.value.trim().toLowerCase(), length = lookupLength(query);
    const matches = patterns.filter(p=>!query || (length===null?p.id.toLowerCase().includes(query):p.cuts.includes(length)));
    byId('siteRows').innerHTML = matches.map(p=>{
      const recipe = patternRecipe(p.cuts).map(([l,n])=>mm(l)+' mm × '+n).join(' + ');
      return `<article class="lookup-card"><strong>${p.id} · Phôi ${mm(p.length)} mm</strong>
        <p>${p.isExisting?'Tồn kho':'Đặt mới'} · Lặp ${p.count} thanh</p>
        <p>${recipe}</p><p>Dư / thanh: ${mm(p.remaining)} mm</p>${printCutBar(p,'site-hatch')}</article>`;
    }).join('') || '<p>Không tìm thấy mẫu phù hợp.</p>';
  }
  byId('openSitePlan').onclick = () => fileInput.click();
  byId('closeSitePlan').onclick = () => viewer.close();
  search.oninput = showMatches;
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    try {
      if (file.size > 8*1024*1024) throw new Error('Tệp quá lớn.');
      const data = JSON.parse(await file.text());
      patterns = readSitePlan(data);
      const created = Date.parse(data.createdAt);
      byId('siteName').textContent = [file.name, patterns.length+' mẫu',
        Number.isFinite(data.kerf) ? 'Mạch cưa '+mm(data.kerf)+' mm' : 'Tệp cũ: chưa có mạch cưa',
        Number.isFinite(created) ? 'Lập '+new Date(created).toLocaleString('vi-VN') : ''].filter(Boolean).join(' · ');
      search.value = '';
      showMatches();
      viewer.showModal();
      search.focus();
    } catch {
      app.notify('Không mở được phương án. Chọn tệp JSON do công cụ xuất.',true);
    }
  };
})();
