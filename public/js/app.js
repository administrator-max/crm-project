/* ============================================================
   Gunung Prisma CRM — app.js
   All frontend logic: API fetching, rendering, charts, forms
   ============================================================ */

// ─── UTILS ───────────────────────────────────────────────────

const fmtRp = v => {
  if (v >= 1e12) return 'Rp ' + (v/1e12).toFixed(2) + 'T';
  if (v >= 1e9)  return 'Rp ' + (v/1e9).toFixed(2) + 'B';
  if (v >= 1e6)  return 'Rp ' + (v/1e6).toFixed(1) + 'M';
  return 'Rp ' + Math.round(v).toLocaleString('id-ID');
};
const fmtN = v => Math.round(v).toLocaleString('id-ID');
const fmtP = v => (parseFloat(v)*100).toFixed(1) + '%';
const fmtDate = d => d ? d.substring(0,10) : '—';

let _charts = {};
function destroyChart(id) {
  if (_charts[id]) { _charts[id].destroy(); delete _charts[id]; }
}

const CHART_FONT = { family: 'DM Sans', size: 11 };
const CHART_TT   = { backgroundColor:'#0D1B2A', titleFont:{family:'Sora',size:12}, bodyFont:CHART_FONT, padding:10, cornerRadius:8 };
const PAL        = ['#0B3D6B','#1A5AA0','#1A7F7A','#2AA9A3','#E8A020','#D4890A','#6B8EBE','#8EB4D8','#A0C4E0'];

function showToast(msg, type='success') {
  const wrap = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function loader(id) {
  document.getElementById(id).innerHTML = '<div class="loader-wrap"><div class="loader"></div></div>';
}

// ─── PAGE NAVIGATION ─────────────────────────────────────────

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t  => t.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  document.getElementById('tab-'  + id).classList.add('active');
  PAGE_LOADERS[id]?.();
}

const PAGE_LOADERS = {
  p1: loadP1,
  p2: loadP2,
  p3: loadP3,
  p4: loadP4,
  p5: loadP5,
  px: loadPX,
};

// ─── P1: MARKET BLUEPRINT ────────────────────────────────────

async function loadP1() {
  try {
    const [overview, trading, mfr, stockists, he] = await Promise.all([
      fetch('/api/market/overview').then(r=>r.json()),
      fetch('/api/market/trading').then(r=>r.json()),
      fetch('/api/market/manufacturers').then(r=>r.json()),
      fetch('/api/market/stockists').then(r=>r.json()),
      fetch('/api/market/heavy-equipment').then(r=>r.json()),
    ]);

    // Metric cards
    const totalMfr = overview.globalMfr + overview.chinaMfr;
    document.getElementById('mc-global-mfr').textContent = totalMfr;
    document.getElementById('mc-trading-offices').textContent = trading.length;
    document.getElementById('mc-trading-vol').textContent = 'Total volume: ' + fmtN(overview.tradingTotal) + ' MT';
    document.getElementById('mc-stockist-counts').textContent = `${overview.stockOEM.count} / ${overview.stockFab.count} / ${overview.stockDist.count}`;
    document.getElementById('mc-stockist-sub').textContent = `OEM ${fmtN(overview.stockOEM.vol)} · Fab ${fmtN(overview.stockFab.vol)} · Distr ${fmtN(overview.stockDist.vol)} MT`;
    document.getElementById('mc-he-ow').textContent = fmtN(overview.heOW) + ' MT';
    document.getElementById('mc-he-wrp').textContent = 'WRP Est. 8% = ' + fmtN(overview.heOW * 0.08) + ' MT/yr';

    // Trading bars
    const maxVol = Math.max(...trading.map(t => parseFloat(t.annual_volume_mt)));
    document.getElementById('tradingBars').innerHTML = trading.map(d => `
      <div class="mi">
        <div class="ml" title="${d.company_name}">${d.company_name}</div>
        <div class="mbw"><div class="mb" style="width:${(d.annual_volume_mt/maxVol*100).toFixed(1)}%;background:${d.color_hex};">
          <span class="mbv">${fmtN(d.annual_volume_mt)}</span>
        </div></div>
        <div class="mp">${(parseFloat(d.market_share_pct)*100).toFixed(1)}%</div>
      </div>
    `).join('');

    // Heavy equipment list
    const heColors = ['var(--primary)','var(--teal)','var(--accent)','#7B68EE','#E67E22','#8E44AD','#16A085','#2C3E50'];
    document.getElementById('heDemand').innerHTML = he.map((h, i) => `
      <div class="di">
        <div class="dr" style="background:${heColors[i]};${i===2?'color:#333':''}">
          ${h.sort_order}
        </div>
        <div class="dinf">
          <div class="dc">${h.company_name}</div>
          <div class="db">${h.brand}</div>
        </div>
        <div class="dn">
          <div class="du">${fmtN(h.est_units_sold)} units</div>
          <div class="dow">OW: ${fmtN(h.total_ow_mt)} MT</div>
        </div>
      </div>
    `).join('') + `
      <div style="margin-top:12px;padding:10px 12px;background:var(--surface2);border-radius:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <span style="font-size:12px;font-weight:700;color:var(--text-secondary);">TOTAL</span>
        <span style="font-size:12px;font-weight:700;">${fmtN(overview.heUnits)} units · OW ${fmtN(overview.heOW)} MT</span>
        <span style="font-size:11px;color:var(--text-muted);">WRP 8% = ${fmtN(overview.heOW*0.08)} MT</span>
      </div>`;

    // Manufacturers grid
    const allMfr = [...mfr.global.map(m=>({...m,tag:''})), ...mfr.china.map(m=>({...m,tag:'CN'}))];
    document.getElementById('mfrGrid').innerHTML = mfr.global.map(m => `
      <div class="mfi">
        <div class="mfn">${m.sort_order}</div>
        <div style="flex:1;min-width:0;">
          <div class="mfbr">${m.brand}</div>
          <div class="mfml">${m.mill_name}</div>
        </div>
        <div class="mfco">${m.country}</div>
      </div>`).join('');

    // Stockist tables
    renderStockistTable('stockOEMBody',    stockists.filter(s=>s.category==='OEM'));
    renderStockistTable('stockFabBody',    stockists.filter(s=>s.category==='Fabricator'));
    renderStockistTable('stockDistBody',   stockists.filter(s=>s.category==='Distributor'));

    // Update section headers
    const oem  = stockists.filter(s=>s.category==='OEM');
    const fab  = stockists.filter(s=>s.category==='Fabricator');
    const dist = stockists.filter(s=>s.category==='Distributor');
    document.getElementById('stockOEMHeader').textContent  = `Stockist — OEM (${oem.length} entries · Total ${fmtN(oem.reduce((s,r)=>s+parseInt(r.annual_volume_mt),0))} MT)`;
    document.getElementById('stockFabHeader').textContent  = `Stockist — Fabricator (${fab.length} entries · Total ${fmtN(fab.reduce((s,r)=>s+parseInt(r.annual_volume_mt),0))} MT)`;
    document.getElementById('stockDistHeader').textContent = `Stockist — Distributor (${dist.length} entries · Total ${fmtN(dist.reduce((s,r)=>s+parseInt(r.annual_volume_mt),0))} MT)`;

  } catch(e) { console.error('P1 load error', e); }
}

function renderStockistTable(tbodyId, rows) {
  document.getElementById(tbodyId).innerHTML = rows.map((r, i) => `
    <tr>
      <td>${i+1}</td>
      <td><b>${r.company_name}</b></td>
      <td>${r.location||'—'}</td>
      <td class="num">${fmtN(r.annual_volume_mt)}</td>
      <td>${r.size_range||'—'}</td>
      <td>${r.remarks||'—'}</td>
      <td>${r.api_status ? `<span class="${r.api_status==='API-P'?'apip':'apiu'}">${r.api_status}</span>` : '—'}</td>
    </tr>`).join('') + `
    <tr>
      <td colspan="3" style="font-weight:700;color:var(--text-secondary);">TOTAL VOLUME</td>
      <td class="num" style="font-weight:700;">${fmtN(rows.reduce((s,r)=>s+parseInt(r.annual_volume_mt),0))}</td>
      <td colspan="3"></td>
    </tr>`;
}

// ─── P2: PRODUCT GRADE ───────────────────────────────────────

async function loadP2() {
  try {
    const products = await fetch('/api/products').then(r=>r.json());
    const WR  = products.filter(p=>p.category==='WR');
    const HiS = products.filter(p=>p.category==='HiS');
    const CCO = products.filter(p=>p.category==='CCO');

    // Metric cards
    document.getElementById('mc-wr-count').textContent  = WR.length;
    document.getElementById('mc-his-count').textContent = HiS.length;
    document.getElementById('mc-cco-count').textContent = CCO.length;

    // WR list
    document.getElementById('wrList').innerHTML = WR.map(p => `
      <div class="pi wr" style="${p.grade_code.startsWith('CRB')?'border-color:#E67E22':''}">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div><div class="pg">${p.grade_code}</div><div class="ptch">${p.technology}</div></div>
          <span class="ptb bwr">WR</span>
        </div>
        <div style="color:${p.grade_code.startsWith('CRB')?'#E67E22':'var(--primary)'};font-size:12px;font-weight:500;margin-top:6px;">${p.function_desc}</div>
        ${p.available_brands ? `<div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${p.available_brands}</div>` : ''}
      </div>`).join('');

    // HiS list
    document.getElementById('hisList').innerHTML = HiS.map(p => `
      <div class="pi his">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div><div class="pg">${p.grade_code}</div><div class="ptch">${p.technology}</div></div>
          <span class="ptb bhis">HiS</span>
        </div>
        <div style="color:var(--teal);font-size:12px;font-weight:500;margin-top:6px;">${p.function_desc}</div>
        ${p.available_brands ? `<div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${p.available_brands}</div>` : ''}
      </div>`).join('');

    // CCO list
    document.getElementById('ccoList').innerHTML = CCO.map(p => `
      <div class="pi cco">
        <div style="display:flex;justify-content:space-between;">
          <div><div class="pg">${p.grade_code}</div><div class="ptch">${p.technology}</div></div>
          <span class="ptb bcco">CCO</span>
        </div>
        <div style="color:#B7770D;font-size:12px;font-weight:500;margin-top:5px;">${p.function_desc}</div>
        ${p.available_brands ? `<div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${p.available_brands}</div>` : ''}
      </div>`).join('');

  } catch(e) { console.error('P2 load error', e); }
}

// ─── P3: SALES PIPELINE ──────────────────────────────────────

let _pipelineData = [];

async function loadP3() {
  try {
    const [summary, data, byCustomer, byPayment, byOwner] = await Promise.all([
      fetch('/api/pipeline/summary').then(r=>r.json()),
      fetch('/api/pipeline').then(r=>r.json()),
      fetch('/api/pipeline/by-customer').then(r=>r.json()),
      fetch('/api/pipeline/by-payment').then(r=>r.json()),
      fetch('/api/pipeline/by-owner').then(r=>r.json()),
    ]);

    _pipelineData = data;

    // Metric cards
    document.getElementById('mc-active-deals').textContent    = summary.active_deals;
    document.getElementById('mc-pipeline-rev').textContent    = fmtRp(summary.pipeline_revenue);
    document.getElementById('mc-pipeline-margin').textContent = fmtRp(summary.pipeline_margin);
    document.getElementById('mc-avg-margin').textContent      = summary.avg_margin_pct + '%';
    document.getElementById('mc-lost-deals').textContent      = summary.lost_deals;
    document.getElementById('mc-lost-rev').textContent        = 'Rp ' + fmtRp(summary.lost_revenue) + ' revenue lost';

    // Pipeline funnel
    document.getElementById('funnelActive').innerHTML = `<div class="fs" style="border-left:3px solid var(--primary);">
      <div class="fd" style="background:var(--primary);"></div>
      <div class="fn" style="font-weight:700;">Quotation (Active)</div>
      <div class="fc">${summary.active_deals} deals</div>
      <div class="fr" style="color:var(--primary);">${fmtRp(summary.pipeline_revenue)}</div>
    </div>
    <div class="fs">
      <div class="fd" style="background:var(--danger);"></div>
      <div class="fn">Lost</div>
      <div class="fc">${summary.lost_deals} deals</div>
      <div class="fr" style="color:var(--danger);">${fmtRp(summary.lost_revenue)}</div>
    </div>`;

    // Owner performance
    const totalRev = byOwner.reduce((s,o)=>s+parseFloat(o.revenue),0);
    document.getElementById('ownerPerf').innerHTML = byOwner.map(o => {
      const pct = totalRev>0 ? (parseFloat(o.revenue)/totalRev*100).toFixed(1) : 0;
      const isIrma = o.sales_owner === 'Irma';
      return `<div style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="${isIrma?'oi':'oj'}">${o.sales_owner}</span>
            <span style="font-size:12px;">${o.deals} deals</span>
          </div>
          <span style="font-size:15px;font-weight:700;">${fmtRp(o.revenue)}</span>
        </div>
        <div class="pbw"><div class="pb" style="width:${pct}%;background:${isIrma?'var(--danger)':'var(--primary)'};"></div></div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${pct}% of active pipeline</div>
      </div>`;
    }).join('');

    // Charts
    renderCustomerRevChart(byCustomer);
    renderPaymentChart(byPayment);
    renderOwnerChart(byOwner);

    // Table
    renderPipelineTable(_pipelineData);

    // Update record count badge
    const active = data.filter(r=>r.stage==='Quotation').length;
    const total  = data.length;
    document.getElementById('tab-p3').querySelector('.tbadge').textContent = active;

  } catch(e) { console.error('P3 load error', e); }
}

function renderCustomerRevChart(byCustomer) {
  destroyChart('customerRevChart');
  _charts['customerRevChart'] = new Chart(document.getElementById('customerRevChart'), {
    type: 'bar',
    data: {
      labels: byCustomer.map(r => r.customer.replace(/PT\.\s?|PT\s/g,'').substring(0,24)),
      datasets: [{ label:'Revenue', data: byCustomer.map(r=>parseFloat(r.total_revenue)), backgroundColor: PAL, borderRadius:5, borderSkipped:false }]
    },
    options: { responsive:true, maintainAspectRatio:false, indexAxis:'y',
      plugins: { legend:{display:false}, tooltip:{...CHART_TT, callbacks:{label:ctx=>' '+fmtRp(ctx.raw)}} },
      scales: {
        x: { grid:{color:'#EEF2F8'}, ticks:{font:CHART_FONT, color:'#4A6080', callback:v=>fmtRp(v)} },
        y: { grid:{display:false}, ticks:{font:CHART_FONT, color:'#0D1B2A'} }
      }
    }
  });
}

function renderPaymentChart(byPayment) {
  destroyChart('paymentChart');
  _charts['paymentChart'] = new Chart(document.getElementById('paymentChart'), {
    type: 'doughnut',
    data: {
      labels: byPayment.map(r=>r.payment_term),
      datasets: [{ data: byPayment.map(r=>parseFloat(r.total_revenue)), backgroundColor:['#0B3D6B','#1A7F7A','#E8A020','#8E44AD'], borderWidth:2, borderColor:'#fff' }]
    },
    options: { responsive:true, maintainAspectRatio:false, cutout:'65%',
      plugins: { legend:{position:'right',labels:{font:CHART_FONT,color:'#4A6080',boxWidth:12,padding:8}},
        tooltip:{...CHART_TT, callbacks:{label:ctx=>` ${ctx.label}: ${fmtRp(ctx.raw)}`}} }
    }
  });
}

function renderOwnerChart(byOwner) {
  destroyChart('ownerChart');
  const colors = {'Irma':'#C8392B','Jordan':'#0B3D6B'};
  _charts['ownerChart'] = new Chart(document.getElementById('ownerChart'), {
    type: 'doughnut',
    data: {
      labels: byOwner.map(o=>`${o.sales_owner}`),
      datasets: [{ data: byOwner.map(o=>parseFloat(o.revenue)), backgroundColor: byOwner.map(o=>colors[o.sales_owner]||'#8EA0B8'), borderWidth:2, borderColor:'#fff' }]
    },
    options: { responsive:true, maintainAspectRatio:false, cutout:'65%',
      plugins: { legend:{position:'bottom',labels:{font:CHART_FONT,color:'#4A6080',boxWidth:12,padding:8}},
        tooltip:{...CHART_TT, callbacks:{label:ctx=>` ${ctx.label}: ${fmtRp(ctx.raw)}`}} }
    }
  });
}

function renderPipelineTable(data) {
  const tb = document.getElementById('pipelineTbody');
  tb.innerHTML = data.map(r => {
    const mp  = parseFloat(r.margin_pct)*100;
    const mc  = mp>30?'color:var(--success);font-weight:600':mp<15?'color:var(--danger)':'';
    const isQ = r.stage==='Quotation';
    return `<tr>
      <td style="white-space:nowrap;font-size:11px;">${fmtDate(r.opportunity_date)}</td>
      <td style="font-size:12px;">${r.customer}</td>
      <td style="font-size:12px;">${r.location||'—'}</td>
      <td style="font-size:12px;max-width:140px;">${r.product}</td>
      <td class="num">${fmtN(r.volume_kg)}</td>
      <td class="num" style="font-weight:600;">${fmtRp(r.revenue)}</td>
      <td class="num">${fmtRp(r.margin)}</td>
      <td class="num" style="${mc}">${mp.toFixed(1)}%</td>
      <td style="font-size:12px;">${r.payment_term}</td>
      <td><span class="sb ${isQ?'sq':'sl'}">${r.stage}</span></td>
      <td>${r.sales_owner==='Jordan'?'<span class="oj">Jordan</span>':r.sales_owner==='Irma'?'<span class="oi">Irma</span>':'—'}</td>
      <td style="font-size:11px;color:var(--text-muted);">${fmtDate(r.expected_close_date)}</td>
      <td style="white-space:nowrap;">
        <button class="btn btn-ghost btn-sm" onclick="openEditPipeline(${r.id})">✏️</button>
        <button class="btn btn-ghost btn-sm" onclick="deletePipeline(${r.id})" style="color:var(--danger);">🗑</button>
      </td>
    </tr>`;
  }).join('');
  document.getElementById('tableCount').textContent = `Showing ${data.length} of ${_pipelineData.length} records`;
}

function filterPipeline() {
  const q  = document.getElementById('pipelineSearch').value.toLowerCase();
  const st = document.getElementById('stageFilter').value;
  const ow = document.getElementById('ownerFilter').value;
  renderPipelineTable(_pipelineData.filter(r =>
    (!q  || r.customer.toLowerCase().includes(q) || r.product.toLowerCase().includes(q) || r.location.toLowerCase().includes(q)) &&
    (!st || r.stage === st) &&
    (!ow || r.sales_owner === ow)
  ));
}

// Pipeline CRUD
function openAddPipeline() {
  document.getElementById('pipelineForm').reset();
  document.getElementById('pipelineFormId').value = '';
  document.getElementById('pipelineModalTitle').textContent = 'Add Opportunity';
  document.getElementById('pipelineModal').classList.add('open');
}

async function openEditPipeline(id) {
  const r = _pipelineData.find(x=>x.id===id);
  if (!r) return;
  document.getElementById('pipelineFormId').value          = r.id;
  document.getElementById('pf_date').value                 = fmtDate(r.opportunity_date);
  document.getElementById('pf_customer').value             = r.customer;
  document.getElementById('pf_location').value             = r.location||'';
  document.getElementById('pf_product').value              = r.product;
  document.getElementById('pf_volume_kg').value            = r.volume_kg;
  document.getElementById('pf_source').value               = r.source||'';
  document.getElementById('pf_buying_price').value         = r.buying_price_kg;
  document.getElementById('pf_selling_price').value        = r.selling_price_kg;
  document.getElementById('pf_transport').value            = r.transport||0;
  document.getElementById('pf_financing').value            = r.financing||0;
  document.getElementById('pf_payment_term').value         = r.payment_term||'';
  document.getElementById('pf_stage').value                = r.stage;
  document.getElementById('pf_sales_owner').value          = r.sales_owner||'';
  document.getElementById('pf_notes').value                = r.notes||'';
  document.getElementById('pipelineModalTitle').textContent = 'Edit Opportunity';
  document.getElementById('pipelineModal').classList.add('open');
}

function closePipelineModal() { document.getElementById('pipelineModal').classList.remove('open'); }

async function savePipeline() {
  const id    = document.getElementById('pipelineFormId').value;
  const body  = {
    opportunity_date:    document.getElementById('pf_date').value,
    customer:            document.getElementById('pf_customer').value,
    location:            document.getElementById('pf_location').value,
    product:             document.getElementById('pf_product').value,
    volume_kg:           parseFloat(document.getElementById('pf_volume_kg').value)||0,
    source:              document.getElementById('pf_source').value,
    buying_price_kg:     parseFloat(document.getElementById('pf_buying_price').value)||0,
    selling_price_kg:    parseFloat(document.getElementById('pf_selling_price').value)||0,
    transport:           parseFloat(document.getElementById('pf_transport').value)||0,
    financing:           parseFloat(document.getElementById('pf_financing').value)||0,
    payment_term:        document.getElementById('pf_payment_term').value,
    stage:               document.getElementById('pf_stage').value,
    probability_pct:     document.getElementById('pf_stage').value==='Quotation'?0.6:0,
    sales_owner:         document.getElementById('pf_sales_owner').value,
    notes:               document.getElementById('pf_notes').value,
  };
  body.expected_close_date = body.probability_pct > 0
    ? new Date(new Date(body.opportunity_date).getTime()+120*86400000).toISOString().split('T')[0]
    : new Date().toISOString().split('T')[0];

  try {
    const url = id ? `/api/pipeline/${id}` : '/api/pipeline';
    const method = id ? 'PUT' : 'POST';
    await fetch(url, { method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
    closePipelineModal();
    await loadP3();
    showToast(id ? 'Opportunity updated' : 'Opportunity added');
  } catch(e) { showToast('Save failed: '+e.message,'error'); }
}

async function deletePipeline(id) {
  if (!confirm('Delete this opportunity?')) return;
  try {
    await fetch('/api/pipeline/'+id, { method:'DELETE' });
    await loadP3();
    showToast('Opportunity deleted');
  } catch(e) { showToast('Delete failed','error'); }
}

// Margin preview on form inputs
function updateMarginPreview() {
  const vol  = parseFloat(document.getElementById('pf_volume_kg').value)||0;
  const buy  = parseFloat(document.getElementById('pf_buying_price').value)||0;
  const sell = parseFloat(document.getElementById('pf_selling_price').value)||0;
  const trn  = parseFloat(document.getElementById('pf_transport').value)||0;
  const fin  = parseFloat(document.getElementById('pf_financing').value)||0;
  const rev  = vol * sell;
  const cogs = vol * buy;
  const margin   = rev - cogs - trn - fin;
  const marginPct= rev>0 ? (margin/rev*100).toFixed(1) : '0.0';
  document.getElementById('pf_margin_preview').textContent =
    `Rev: ${fmtRp(rev)} · Margin: ${fmtRp(margin)} (${marginPct}%)`;
}

// ─── P4: CUSTOMER RELATIONSHIP ───────────────────────────────

async function loadP4() {
  try {
    const accounts = await fetch('/api/crm/accounts').then(r=>r.json());
    // Update metric cards
    document.getElementById('mc-crm-accounts').textContent  = accounts.length;
    const totalInquiries = accounts.reduce((s,a)=>{
      const m = (a.status||'').match(/(\d+)\s+Inquir/);
      return s + (m ? parseInt(m[1]) : 0);
    }, 0);
    document.getElementById('mc-crm-inquiries').textContent = totalInquiries;
    const totalContacts = accounts.reduce((s,a)=>s+a.contacts.length, 0);
    document.getElementById('mc-crm-contacts').textContent  = totalContacts;
    const owners = [...new Set(accounts.map(a=>a.owner).filter(Boolean))];
    document.getElementById('mc-crm-owner').textContent     = owners.join(', ') || '—';

    // Render CRM cards
    document.getElementById('crmCards').innerHTML = accounts.map((a, idx) => `
      <div class="crmc">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;">
          <div>
            <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">ACCOUNT #${idx+1}</div>
            <div style="font-weight:600;font-size:15px;">${a.company}</div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:3px;">📌 ${a.idea||'—'}</div>
          </div>
          <div style="text-align:right;">
            <div class="cstat">${a.status||'—'}</div>
            <div style="margin-top:6px;"><span class="oj">${a.owner}</span></div>
          </div>
        </div>
        <div class="g2" style="gap:16px;">
          <div>
            <div style="font-size:11px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Contacts</div>
            <div style="display:flex;flex-direction:column;gap:7px;">
              ${a.contacts.map(c=>`
                <div style="background:var(--surface2);padding:10px;border-radius:8px;">
                  <div style="font-size:13px;font-weight:600;">${c.sort_order}. ${c.name||'—'}</div>
                  ${c.email?`<div style="font-size:12px;color:var(--text-muted);">✉️ ${c.email}</div>`:''}
                  ${c.role?`<div style="font-size:12px;color:var(--text-muted);">${c.role}${c.phone?' · 📞 '+c.phone:''}</div>`:''}
                  ${!c.role&&c.phone?`<div style="font-size:12px;color:var(--text-muted);">📞 ${c.phone}</div>`:''}
                </div>`).join('')}
            </div>
          </div>
          <div>
            <div style="font-size:11px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Sub-Sectors</div>
            <div style="display:flex;flex-direction:column;gap:5px;margin-bottom:10px;">
              ${a.sub_sectors.map(s=>`
                <div style="background:var(--surface2);padding:7px 12px;border-radius:7px;font-size:12px;">
                  ${s.sector_name}${s.product_interest?` · <b>${s.product_interest}</b>`:''}
                </div>`).join('')}
            </div>
            <div style="padding:10px;background:#E3F0FF;border-radius:8px;margin-bottom:7px;">
              <div style="font-size:10px;font-weight:700;color:var(--primary);margin-bottom:3px;">SYNTHESIS</div>
              <div style="font-size:12px;color:var(--text-secondary);">${a.synthesis||'—'}</div>
            </div>
            <div style="padding:10px;background:#${a.next_steps[0]?.step_text?.includes('✅')?'E8F5E9':'FFF8E1'};border-radius:8px;">
              <div style="font-size:10px;font-weight:700;color:${a.next_steps[0]?.step_text?.includes('✅')?'var(--success)':'#B7770D'};margin-bottom:3px;">NEXT STEPS</div>
              ${a.next_steps.map(n=>`<div style="font-size:12px;color:var(--text-secondary);">${n.step_text}</div>`).join('')}
            </div>
          </div>
        </div>
      </div>`).join('');

    // Pipeline connection table
    document.getElementById('crmPipelineTable').innerHTML = accounts.map(a => `
      <tr>
        <td><b>${a.company}</b></td>
        <td>${a.pipeline.total_deals} deals (${a.pipeline.lost_deals} lost · ${a.pipeline.active_deals} active)</td>
        <td class="num">${fmtRp(a.pipeline.active_revenue||0)}</td>
        <td class="num">${fmtRp(a.pipeline.active_margin||0)}</td>
        <td><span class="sb sq">Active</span></td>
      </tr>`).join('');

  } catch(e) { console.error('P4 load error', e); }
}

// ─── P5: SALES ACTIVITY ──────────────────────────────────────

let _activitiesData = [];

async function loadP5() {
  try {
    const activities = await fetch('/api/activities').then(r=>r.json());
    _activitiesData  = activities;
    renderActivitiesTable(activities);
  } catch(e) { console.error('P5 load error', e); }
}

function renderActivitiesTable(data) {
  if (data.length === 0) {
    document.getElementById('activitiesContent').innerHTML = `
      <div class="empty">
        <div class="eicon">📋</div>
        <div class="etitle">No Activity Records Yet</div>
        <div class="edesc">Click "+ Add Activity" to track your first sales activity.</div>
      </div>`;
    return;
  }
  document.getElementById('activitiesContent').innerHTML = `
    <div class="tscroll">
      <table class="dt">
        <thead><tr>
          <th>Date</th><th>Sales Person</th><th>Customer Visited</th>
          <th class="num">Calls</th><th class="num">Meetings</th>
          <th class="num">Quotations</th><th class="num">New Opps.</th>
          <th class="num">Deals Closed</th><th>Notes</th><th></th>
        </tr></thead>
        <tbody>${data.map(r=>`<tr class="activity-row">
          <td style="white-space:nowrap;">${fmtDate(r.activity_date)}</td>
          <td>${r.sales_person==='Jordan'?'<span class="oj">Jordan</span>':r.sales_person==='Irma'?'<span class="oi">Irma</span>':r.sales_person}</td>
          <td>${r.customer_visited||'—'}</td>
          <td class="num">${r.calls_made}</td>
          <td class="num">${r.meetings}</td>
          <td class="num">${r.quotations_sent}</td>
          <td class="num">${r.new_opportunities}</td>
          <td class="num">${r.deals_closed}</td>
          <td style="max-width:200px;font-size:12px;">${r.notes||'—'}</td>
          <td><button class="btn btn-ghost btn-sm" onclick="deleteActivity(${r.id})" style="color:var(--danger);">🗑</button></td>
        </tr>`).join('')}</tbody>
      </table>
    </div>`;
}

function openAddActivity() { document.getElementById('activityModal').classList.add('open'); }
function closeActivityModal() { document.getElementById('activityModal').classList.remove('open'); }

async function saveActivity() {
  const body = {
    activity_date:    document.getElementById('af_date').value,
    sales_person:     document.getElementById('af_person').value,
    customer_visited: document.getElementById('af_customer').value,
    calls_made:       parseInt(document.getElementById('af_calls').value)||0,
    meetings:         parseInt(document.getElementById('af_meetings').value)||0,
    quotations_sent:  parseInt(document.getElementById('af_quotations').value)||0,
    new_opportunities:parseInt(document.getElementById('af_opps').value)||0,
    deals_closed:     parseInt(document.getElementById('af_deals').value)||0,
    notes:            document.getElementById('af_notes').value,
  };
  if (!body.activity_date || !body.sales_person) {
    showToast('Date and Sales Person are required','error');
    return;
  }
  try {
    await fetch('/api/activities', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
    document.getElementById('activityForm').reset();
    closeActivityModal();
    await loadP5();
    showToast('Activity logged');
  } catch(e) { showToast('Save failed','error'); }
}

async function deleteActivity(id) {
  if (!confirm('Delete this activity?')) return;
  try {
    await fetch('/api/activities/'+id, { method:'DELETE' });
    await loadP5();
    showToast('Activity deleted');
  } catch(e) { showToast('Delete failed','error'); }
}

// ─── PX: EQUIPMENT MRO MODEL ─────────────────────────────────

let _mroData = [];

async function loadPX() {
  try {
    const [mro, summary] = await Promise.all([
      fetch('/api/mro').then(r=>r.json()),
      fetch('/api/mro/summary').then(r=>r.json()),
    ]);
    _mroData = mro;

    document.getElementById('mc-mro-entries').textContent = summary.entries;
    document.getElementById('mc-mro-total').textContent   = (parseFloat(summary.total_demand_t)||0).toFixed(2) + ' T';

    renderMROTable(mro);
  } catch(e) { console.error('PX load error', e); }
}

function renderMROTable(data) {
  if (data.length === 0) {
    document.getElementById('mroContent').innerHTML = `
      <div class="empty">
        <div class="eicon">⚙️</div>
        <div class="etitle">MRO Model — Awaiting Data Entry</div>
        <div class="edesc">Calculates annual wear part demand based on equipment type, quantity, and replacement cycles.</div>
        <div style="margin-top:24px;background:var(--surface2);border-radius:var(--radius);padding:20px;text-align:left;max-width:660px;margin:24px auto 0;">
          <div style="font-size:13px;font-weight:600;margin-bottom:12px;color:var(--text-secondary);">Model Input Fields</div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
            ${['🏭 Customer','📍 Site','🚜 Equipment Type','🔢 Equipment Qty','🔩 Wear Part','📅 Replacement Cycle (Mo.)','⚖️ Plate Weight / Repl. (kg)','📊 Est. Annual Demand (T)','📝 Notes']
              .map(f=>`<div style="background:var(--surface);padding:8px 12px;border-radius:6px;font-size:12px;border:1px solid var(--border);">${f}</div>`).join('')}
          </div>
          <div style="margin-top:14px;padding:12px;background:#E3F0FF;border-radius:8px;font-size:12px;color:var(--primary);">
            💡 <b>Formula:</b> Annual Demand (T) = (Equipment Qty × Plate Weight × 12 / Cycle Months) / 1000
          </div>
        </div>
      </div>`;
    return;
  }
  document.getElementById('mroContent').innerHTML = `
    <div class="tscroll">
      <table class="dt">
        <thead><tr>
          <th>Customer</th><th>Site</th><th>Equipment Type</th>
          <th class="num">Qty</th><th>Wear Part</th>
          <th class="num">Cycle (Mo.)</th><th class="num">Weight (kg)</th>
          <th class="num">Est. Annual (T)</th><th>Notes</th><th></th>
        </tr></thead>
        <tbody>${data.map(r=>`<tr>
          <td>${r.customer||'—'}</td>
          <td>${r.site||'—'}</td>
          <td>${r.equipment_type||'—'}</td>
          <td class="num">${r.equipment_qty}</td>
          <td>${r.wear_part||'—'}</td>
          <td class="num">${r.replacement_cycle_months}</td>
          <td class="num">${fmtN(r.plate_weight_kg)}</td>
          <td class="num mro-calc-field">${parseFloat(r.est_annual_demand_t).toFixed(3)}</td>
          <td style="font-size:12px;">${r.notes||'—'}</td>
          <td style="white-space:nowrap;">
            <button class="btn btn-ghost btn-sm" onclick="openEditMRO(${r.id})">✏️</button>
            <button class="btn btn-ghost btn-sm" onclick="deleteMRO(${r.id})" style="color:var(--danger);">🗑</button>
          </td>
        </tr>`).join('')}
        <tr style="background:var(--surface2);">
          <td colspan="7" style="font-weight:700;color:var(--text-secondary);">TOTAL ESTIMATED ANNUAL DEMAND</td>
          <td class="num mro-calc-field">${data.reduce((s,r)=>s+parseFloat(r.est_annual_demand_t),0).toFixed(3)} T</td>
          <td colspan="2"></td>
        </tr>
        </tbody>
      </table>
    </div>`;
}

function openAddMRO()  { document.getElementById('mroForm').reset(); document.getElementById('mroFormId').value=''; document.getElementById('mroModal').classList.add('open'); }
function closeMROModal() { document.getElementById('mroModal').classList.remove('open'); }

async function openEditMRO(id) {
  const r = _mroData.find(x=>x.id===id);
  if (!r) return;
  document.getElementById('mroFormId').value                     = r.id;
  document.getElementById('mf_customer').value                   = r.customer||'';
  document.getElementById('mf_site').value                       = r.site||'';
  document.getElementById('mf_equipment_type').value             = r.equipment_type||'';
  document.getElementById('mf_equipment_qty').value              = r.equipment_qty||0;
  document.getElementById('mf_wear_part').value                  = r.wear_part||'';
  document.getElementById('mf_replacement_cycle_months').value   = r.replacement_cycle_months||12;
  document.getElementById('mf_plate_weight_kg').value            = r.plate_weight_kg||0;
  document.getElementById('mf_notes').value                      = r.notes||'';
  document.getElementById('mroModal').classList.add('open');
  updateMROPreview();
}

function updateMROPreview() {
  const qty   = parseInt(document.getElementById('mf_equipment_qty').value)||0;
  const wt    = parseFloat(document.getElementById('mf_plate_weight_kg').value)||0;
  const cycle = parseFloat(document.getElementById('mf_replacement_cycle_months').value)||12;
  const demand = cycle>0 ? (qty * wt * 12 / cycle / 1000).toFixed(4) : '0.0000';
  document.getElementById('mf_demand_preview').textContent = `Est. Annual Demand: ${demand} T`;
}

async function saveMRO() {
  const id   = document.getElementById('mroFormId').value;
  const body = {
    customer:                  document.getElementById('mf_customer').value,
    site:                      document.getElementById('mf_site').value,
    equipment_type:            document.getElementById('mf_equipment_type').value,
    equipment_qty:             parseInt(document.getElementById('mf_equipment_qty').value)||0,
    wear_part:                 document.getElementById('mf_wear_part').value,
    replacement_cycle_months:  parseFloat(document.getElementById('mf_replacement_cycle_months').value)||12,
    plate_weight_kg:           parseFloat(document.getElementById('mf_plate_weight_kg').value)||0,
    notes:                     document.getElementById('mf_notes').value,
  };
  try {
    const url = id ? `/api/mro/${id}` : '/api/mro';
    await fetch(url, { method: id?'PUT':'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
    closeMROModal();
    await loadPX();
    showToast(id ? 'MRO entry updated' : 'MRO entry added');
  } catch(e) { showToast('Save failed','error'); }
}

async function deleteMRO(id) {
  if (!confirm('Delete this MRO entry?')) return;
  try {
    await fetch('/api/mro/'+id, { method:'DELETE' });
    await loadPX();
    showToast('MRO entry deleted');
  } catch(e) { showToast('Delete failed','error'); }
}

// ─── INIT ────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  // Set current date
  const now = new Date();
  document.getElementById('headerDate').textContent = '📅 ' + now.toLocaleDateString('en-US',{month:'short',year:'numeric'});

  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(el => {
    el.addEventListener('click', e => { if (e.target===el) el.classList.remove('open'); });
  });

  // Load first page
  loadP1();
});
