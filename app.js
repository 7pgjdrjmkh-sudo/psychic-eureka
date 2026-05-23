/**
 * AI Smart Entry Tracker - 한국증시 PWA
 * 
 * 데모 모드: 백엔드 없이 시뮬레이션 데이터로 동작
 * 실제 모드: FastAPI 백엔드 연동
 */

// ===== 설정 =====
const CONFIG = {
  API_URL: '',  // 비어있으면 데모 모드
  DEMO_MODE: true,
};

// ===== 상태 =====
let currentTicker = '';
let currentResult = null;

// ===== 분석 실행 =====
async function analyzeStock() {
  const input = document.getElementById('tickerInput').value.trim();
  if (!input) {
    showToast('종목코드 또는 종목명을 입력해주세요', 'error');
    return;
  }
  await runAnalysis(input, '');
}

async function quickAnalyze(ticker, name) {
  document.getElementById('tickerInput').value = name;
  await runAnalysis(ticker, name);
}

async function runAnalysis(ticker, name) {
  showLoading();
  currentTicker = ticker;

  try {
    let result;
    if (CONFIG.DEMO_MODE || !CONFIG.API_URL) {
      result = await generateDemoAnalysis(ticker, name);
    } else {
      const res = await fetch(`${CONFIG.API_URL}/api/v1/stocks/analyze/${ticker}`);
      if (!res.ok) throw new Error('분석 실패');
      result = await res.json();
    }
    currentResult = result;
    renderResult(result);
  } catch (err) {
    showToast('분석 중 오류가 발생했습니다: ' + err.message, 'error');
    showEmpty();
  }
}

// ===== 로딩 UI =====
function showLoading() {
  document.getElementById('emptyState').style.display = 'none';
  document.getElementById('resultSection').style.display = 'none';
  document.getElementById('loadingState').style.display = 'block';
  setBtn(true);
  animateLoadingSteps();
}

function animateLoadingSteps() {
  const steps = ['step1','step2','step3','step4'];
  const texts = ['OHLCV 데이터 수집 중','기술적 지표 계산 중','수급/뉴스 분석 중','AI 스코어링 중'];
  let i = 0;
  const iv = setInterval(() => {
    if (i > 0) document.getElementById(steps[i-1]).classList.replace('active','done');
    if (i < steps.length) {
      document.getElementById(steps[i]).classList.add('active');
      document.getElementById('loadingText').textContent = texts[i];
      i++;
    } else { clearInterval(iv); }
  }, 500);
}

function showEmpty() {
  document.getElementById('emptyState').style.display = 'block';
  document.getElementById('resultSection').style.display = 'none';
  document.getElementById('loadingState').style.display = 'none';
  setBtn(false);
}

function setBtn(loading) {
  const btn = document.getElementById('analyzeBtn');
  btn.disabled = loading;
  btn.querySelector('.btn-text').style.display = loading ? 'none' : 'inline';
  btn.querySelector('.btn-spinner').style.display = loading ? 'inline-block' : 'none';
}

// ===== 결과 렌더링 =====
function renderResult(data) {
  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('emptyState').style.display = 'none';
  document.getElementById('resultSection').style.display = 'block';
  setBtn(false);

  // Stock Info
  document.getElementById('stockName').textContent = data.stock_info.name;
  document.getElementById('stockCode').textContent = data.ticker;
  document.getElementById('currentPrice').textContent = formatPrice(data.stock_info.price);
  const changeEl = document.getElementById('priceChange');
  const chg = data.stock_info.change_pct;
  changeEl.textContent = `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%`;
  changeEl.style.color = chg >= 0 ? 'var(--green)' : 'var(--red)';

  // Score Gauge
  const score = data.overall_score;
  animateGauge(score);
  document.getElementById('gaugeScore').textContent = Math.round(score);
  const badge = document.getElementById('scoreBadge');
  badge.textContent = getScoreLabel(score);
  badge.style.background = getScoreColor(score, true);
  badge.style.color = getScoreColor(score);

  // Signals
  renderSignal('sigBuy', data.signals.buy_signal);
  renderSignal('sigSplit', data.signals.split_buy_signal);
  renderSignal('sigOverheat', data.signals.overheat_signal);
  renderSignal('sigSell', data.signals.short_sell_signal);
  renderSignal('sigHold', data.signals.hold_signal);

  // Categories
  renderCategory('catTech', data.technical_score, data.explanation.technical_basis);
  renderCategory('catSupply', data.supply_demand_score, data.explanation.supply_basis);
  renderCategory('catNews', data.news_score, data.explanation.news_basis);
  renderCategory('catSentiment', data.sentiment_score, data.explanation.risk_analysis);

  // Indicators
  renderIndicators(data.indicators_summary);

  // XAI
  renderXAI(data.explanation);

  // Risks
  renderRisks(data.risk_factors);

  // Action
  document.getElementById('actionCard').textContent = data.explanation.action_suggestion;
}

function animateGauge(score) {
  const fill = document.getElementById('gaugeFill');
  const offset = 534 - (534 * score / 100);
  fill.style.stroke = getScoreColor(score);
  setTimeout(() => { fill.style.strokeDashoffset = offset; }, 100);
}

function renderSignal(id, value) {
  const el = document.getElementById(id);
  el.querySelector('.sig-value').textContent = Math.round(value);
  const bar = el.querySelector('.sig-bar-fill');
  bar.style.width = value + '%';
  bar.style.background = getScoreColor(value);
}

function renderCategory(id, score, reason) {
  const el = document.getElementById(id);
  el.querySelector('.cat-score').textContent = Math.round(score) + '점';
  el.querySelector('.cat-score').style.color = getScoreColor(score);
  const bar = el.querySelector('.cat-bar-fill');
  bar.style.width = score + '%';
  bar.style.background = getScoreColor(score);
  el.querySelector('.cat-reason').textContent = reason || '-';
}

function renderIndicators(indicators) {
  const grid = document.getElementById('indicatorsGrid');
  const items = [
    { label: 'RSI(14)', value: indicators.RSI?.toFixed(1) || '-' },
    { label: 'MACD', value: indicators.MACD_cross === 'golden' ? '골든크로스' : indicators.MACD_cross === 'dead' ? '데드크로스' : '중립' },
    { label: 'BB위치', value: ((indicators.BB_position || 0) * 100).toFixed(0) + '%' },
    { label: '거래량비', value: (indicators.volume_ratio || 1).toFixed(1) + 'x' },
    { label: '정배열', value: indicators.ma_aligned ? '✅' : '❌' },
    { label: '지지선', value: formatPrice(indicators.support) },
  ];
  grid.innerHTML = items.map(i => `<div class="indicator-item"><span class="ind-label">${i.label}</span><span class="ind-value">${i.value}</span></div>`).join('');
}

function renderXAI(explanation) {
  const list = document.getElementById('xaiList');
  const sections = [
    { icon: '📊', title: '종합 판단', content: explanation.reasoning },
    { icon: '📈', title: '기술적 근거', content: explanation.technical_basis },
    { icon: '💰', title: '수급 근거', content: explanation.supply_basis },
    { icon: '📰', title: '뉴스 근거', content: explanation.news_basis },
    { icon: '⚡', title: '리스크 분석', content: explanation.risk_analysis },
  ];
  list.innerHTML = sections.map((s, i) => `
    <div class="xai-item ${i === 0 ? 'open' : ''}" onclick="toggleXAI(this)">
      <div class="xai-header">
        <div class="xai-header-left"><span>${s.icon}</span><span class="xai-title">${s.title}</span></div>
        <span class="xai-toggle">▼</span>
      </div>
      <div class="xai-content">${s.content}</div>
    </div>
  `).join('');
}

function renderRisks(risks) {
  const section = document.getElementById('riskSection');
  const list = document.getElementById('riskList');
  if (!risks || risks.length === 0) { section.style.display = 'none'; return; }
  section.style.display = 'block';
  list.innerHTML = risks.map(r => `<div class="risk-item">⚠️ ${r}</div>`).join('');
}

function toggleXAI(el) { el.classList.toggle('open'); }

// ===== 탭 전환 =====
function switchTab(tab, el) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');

  if (tab === 'backtest' && currentTicker) {
    showToast('백테스트 기능은 백엔드 연동 시 사용 가능합니다', 'info');
  } else if (tab === 'chart' && currentTicker) {
    window.open(`https://m.stock.naver.com/domestic/stock/${currentTicker}/total`, '_blank');
  } else if (tab === 'info') {
    showToast('AI Smart Entry Tracker v1.0 - 한국증시 전용', 'info');
  }
}

// ===== 유틸리티 =====
function formatPrice(price) {
  if (!price) return '-';
  return Math.round(price).toLocaleString('ko-KR') + '원';
}

function getScoreLabel(score) {
  if (score >= 75) return '강력 매수';
  if (score >= 60) return '매수 고려';
  if (score >= 45) return '중립 (관망)';
  if (score >= 30) return '주의';
  return '매수 보류';
}

function getScoreColor(score, bg = false) {
  if (score >= 70) return bg ? 'var(--green-bg)' : 'var(--green)';
  if (score >= 50) return bg ? 'var(--blue-bg)' : 'var(--blue)';
  if (score >= 35) return bg ? 'var(--yellow-bg)' : 'var(--yellow)';
  return bg ? 'var(--red-bg)' : 'var(--red)';
}

function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast show ' + type;
  setTimeout(() => { toast.className = 'toast'; }, 3000);
}

// ===== 데모 데이터 생성 =====
async function generateDemoAnalysis(ticker, name) {
  await delay(2200);

  const stocks = {
    '005930': { name: '삼성전자', price: 72800, change: 1.24 },
    '000660': { name: 'SK하이닉스', price: 198500, change: 2.15 },
    '035720': { name: '카카오', price: 42350, change: -0.82 },
    '035420': { name: 'NAVER', price: 215000, change: 0.47 },
    '051910': { name: 'LG화학', price: 398000, change: -1.35 },
    '006400': { name: '삼성SDI', price: 412000, change: 0.98 },
    '005380': { name: '현대차', price: 245500, change: 1.65 },
    '068270': { name: '셀트리온', price: 178000, change: -0.56 },
  };

  const info = stocks[ticker] || { name: name || `종목(${ticker})`, price: 50000 + Math.random() * 50000, change: (Math.random() - 0.5) * 4 };

  // 랜덤 시드 기반 일관된 점수 생성
  const seed = hashCode(ticker);
  const rsi = 25 + seededRandom(seed, 1) * 50;
  const techScore = 35 + seededRandom(seed, 2) * 40;
  const supplyScore = 35 + seededRandom(seed, 3) * 40;
  const newsScore = 40 + seededRandom(seed, 4) * 30;
  const sentimentScore = 35 + seededRandom(seed, 5) * 35;
  const overall = techScore * 0.4 + supplyScore * 0.3 + newsScore * 0.2 + sentimentScore * 0.1;

  const macdCross = rsi < 40 ? 'golden' : rsi > 65 ? 'dead' : 'none';
  const bbPos = rsi / 100;
  const volRatio = 0.8 + seededRandom(seed, 6) * 1.5;
  const maAligned = techScore > 60;

  const buySignal = Math.min(100, overall * 0.7 + (rsi < 35 ? 15 : 0) + (macdCross === 'golden' ? 10 : 0));
  const splitBuy = buySignal * 0.8 + (rsi < 25 ? 20 : 0);
  const overheat = Math.min(100, (rsi > 70 ? 30 : 0) + (bbPos > 0.85 ? 25 : 0) + (volRatio > 2 ? 15 : 0));
  const sellSignal = Math.min(100, 100 - overall + (rsi > 75 ? 15 : 0));
  const holdSignal = Math.min(100, 50 + (maAligned ? 20 : 0) + (rsi > 40 && rsi < 60 ? 10 : 0));

  const support = Math.round(info.price * 0.93);
  const resistance = Math.round(info.price * 1.08);

  return {
    ticker: ticker,
    overall_score: round(overall),
    technical_score: round(techScore),
    supply_demand_score: round(supplyScore),
    news_score: round(newsScore),
    sentiment_score: round(sentimentScore),
    stock_info: { name: info.name, price: info.price, change_pct: round(info.change), market: 'KOSPI/KOSDAQ' },
    fundamental: { PER: round(10 + seededRandom(seed, 7) * 20), PBR: round(0.5 + seededRandom(seed, 8) * 2, 2), DIV: round(seededRandom(seed, 9) * 3, 2) },
    signals: {
      buy_signal: round(buySignal),
      split_buy_signal: round(Math.min(100, splitBuy)),
      overheat_signal: round(overheat),
      short_sell_signal: round(sellSignal),
      hold_signal: round(holdSignal),
    },
    indicators_summary: {
      RSI: round(rsi),
      MACD_cross: macdCross,
      BB_position: round(bbPos, 3),
      volume_ratio: round(volRatio),
      ma_aligned: maAligned,
      support: support,
      resistance: resistance,
    },
    explanation: {
      reasoning: `종합 점수 ${round(overall)}점으로 '${getScoreLabel(overall)}' 상태입니다. 기술적 분석(${round(techScore)}점), 수급(${round(supplyScore)}점), 뉴스(${round(newsScore)}점), 심리(${round(sentimentScore)}점)를 가중 합산한 결과입니다.`,
      technical_basis: `[기술적 근거] RSI ${round(rsi)} ${rsi < 30 ? '과매도 구간 (매수 기회)' : rsi > 70 ? '과매수 구간 (주의)' : '중립 구간'} / MACD ${macdCross === 'golden' ? '골든크로스 발생 (상승 전환)' : macdCross === 'dead' ? '데드크로스 발생 (하락 전환)' : '중립'} / 이동평균선 ${maAligned ? '정배열 (강한 상승 추세)' : '비정배열'}`,
      supply_basis: `[수급 근거] 외국인 ${supplyScore > 55 ? '순매수 흐름' : '순매도 흐름'} / 기관 ${supplyScore > 50 ? '매수 우위' : '매도 우위'}`,
      news_basis: `[뉴스 근거] 최근 뉴스 분석: ${newsScore > 60 ? '긍정적 뉴스 흐름' : newsScore < 40 ? '부정적 뉴스 흐름' : '중립적 뉴스 흐름'}`,
      risk_analysis: `현재 일일 변동성(ATR) ${round(1.5 + seededRandom(seed, 10) * 2.5)}%. 지지선 ${support.toLocaleString()}원, 저항선 ${resistance.toLocaleString()}원. ${rsi > 65 ? '변동성이 높아 분할 매수/매도 전략을 권장합니다.' : '변동성이 안정적인 구간입니다.'}`,
      action_suggestion: overall >= 70
        ? `매수 적합 구간입니다. 1차 진입가 ${info.price.toLocaleString()}원, 2차 분할매수 ${Math.round(info.price * 0.97).toLocaleString()}원 부근을 제안합니다. 목표가 ${Math.round(info.price * 1.08).toLocaleString()}원, 손절가 ${Math.round(info.price * 0.95).toLocaleString()}원.`
        : overall >= 50
        ? `관망 또는 소량 진입 구간입니다. 추세 확인 후 ${Math.round(info.price * 0.95).toLocaleString()}원 이하에서 분할 매수를 고려하세요.`
        : `매수 보류를 권장합니다. 지지선(${support.toLocaleString()}원) 확인 후 반등 시 진입을 검토하세요.`,
    },
    risk_factors: generateRisks(rsi, bbPos, volRatio, overall, maAligned),
  };
}

function generateRisks(rsi, bbPos, volRatio, overall, maAligned) {
  const risks = [];
  if (rsi > 70) risks.push('RSI 과매수 구간 - 단기 조정 가능성');
  if (rsi < 30) risks.push('RSI 과매도 구간 - 추가 하락 가능성 존재');
  if (bbPos > 0.85) risks.push('볼린저밴드 상단 돌파 - 과열 주의');
  if (volRatio > 2.5) risks.push('거래량 급증 - 단기 변동성 확대 가능');
  if (!maAligned) risks.push('이동평균선 역배열 - 하락 추세 지속 가능');
  if (overall > 80) risks.push('과열 시그널 감지 - 차익실현 매물 출회 가능');
  return risks;
}

// ===== 유틸 함수 =====
function delay(ms) { return new Promise(r => setTimeout(r, ms)); }
function round(n, d = 1) { const f = Math.pow(10, d); return Math.round(n * f) / f; }
function hashCode(s) { let h = 0; for (let i = 0; i < s.length; i++) { h = ((h << 5) - h) + s.charCodeAt(i); h |= 0; } return Math.abs(h); }
function seededRandom(seed, n) { const x = Math.sin(seed + n * 9301) * 10000; return x - Math.floor(x); }

// ===== 입력 이벤트 =====
document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('tickerInput');
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') analyzeStock();
  });
});
