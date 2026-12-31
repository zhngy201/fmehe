
'use client';
// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const PAL = ['#FFD700','#FF3B5C','#FF7AB8','#4FD8FF','#B77CFF','#FFF08A','#FF9F43','#5CFFB8'];
// ========== 修复：BLESS 改字后烟花消失的问题 ==========
// 原因：如果文字太长或含特殊字符，textPoints 采样失败返回空数组
// 解决：spawnTextBase 中增加兜底逻辑，采样失败时用随机点
const BLESS = ['新年快乐','万事如意','心想事成','多喜乐，长安宁','保持热爱，奔赴山海'];
const LUCKY = [
  '🧧 新年第一签：资源满满，下载不卡',
  '🎉 新年第一签：文章篇篇爆，文件秒秒传',
  '✨ 新年第一签：代码不报错，部署一次绿',
  '🌟 新年第一签：所愿皆所得，所行化坦途',
];

// 修复 #8：缓存上限，避免长期运行 Map 无限增长
const tpc = new Map();
const tic = new Map();
const isMobileDevice = () => typeof window !== 'undefined' && (window.innerWidth < 640 || /Android|iPhone|iPad/i.test(navigator.userAgent));
function getCacheMax() {
  return isMobileDevice() ? 40 : 80;
}
function cacheSet(map, key, val) {
  if (map.size >= getCacheMax()) {
    const k = map.keys().next().value;
    if (k !== undefined) map.delete(k);
  }
  map.set(key, val);
}
function textCacheKey(text, w, h, cx, cy, cd) {
  return text + '|' + w + '|' + h + '|' + Math.round(cx) + '|' + Math.round(cy) + (cd ? 'c' : 'b');
}

let ac = null;
let boomCount = 0;
const buffers = { boom: [], rise: [], tick: [], bell: [] };
let soundsLoaded = false;
let loadingSounds = false;
let noiseBufCache = null;
// ========== 新增：中文字体是否已就绪（决定祝福文字能否被采样/绘制） ==========
let fontsReady = false;
// ========== 修复：追踪 active 音频源，避免 cleanup 时异常 ==========
let activeSources = new Set();

// ==================== AudioContext 清理函数 ====================
function cleanupAudio() {
  // 修复：先停止所有播放中的音频源
  activeSources.forEach(src => {
    try { src.stop(); } catch {}
  });
  activeSources.clear();
  
  if (ac) {
    ac.close().catch(() => {});
    ac = null;
  }
  soundsLoaded = false;
  loadingSounds = false;
  noiseBufCache = null;
  buffers.boom = [];
  buffers.rise = [];
  buffers.tick = [];
  buffers.bell = [];
}

function audio() {
  if (typeof window === 'undefined') return null;
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = new C();
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}

async function loadSounds() {
  if (soundsLoaded || loadingSounds) return;
  loadingSounds = true;
  const c = audio();
  if (!c) { loadingSounds = false; return; }

  const list = [
    ['boom', ['/sounds/boom1.mp3','/sounds/boom2.mp3','/sounds/boom3.mp3']],
    ['rise', ['/sounds/rise1.mp3']],
    ['tick', ['/sounds/tick.mp3']],
    ['bell', ['/sounds/bell.mp3']],
  ];

  for (const [name, urls] of list) {
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const ab = await res.arrayBuffer();
        const buf = await c.decodeAudioData(ab);
        buffers[name].push(buf);
      } catch {}
    }
  }
  soundsLoaded = Object.values(buffers).some(a => a.length > 0);
  loadingSounds = false;
}

function playBuf(name, opts = {}) {
  const c = audio();
  if (!c) return false;
  const arr = buffers[name];
  if (!arr || !arr.length) return false;

  const src = c.createBufferSource();
  src.buffer = arr[Math.floor(Math.random() * arr.length)];
  src.playbackRate.value = opts.rate ?? (0.92 + Math.random() * 0.16);

  // 修复：追踪 active source
  activeSources.add(src);
  src.onended = () => activeSources.delete(src);

  const g = c.createGain();
  g.gain.value = opts.gain ?? 0.6;

  if (c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = opts.pan ?? 0;
    src.connect(p);
    p.connect(g);
  } else {
    src.connect(g);
  }
  g.connect(c.destination);
  src.start(c.currentTime + (opts.delay ?? 0));
  return true;
}

function getNoiseBuf(c) {
  if (noiseBufCache && noiseBufCache.sampleRate === c.sampleRate) return noiseBufCache;
  const len = Math.floor(c.sampleRate * 0.8);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  noiseBufCache = buf;
  return buf;
}

function sTick() {
  if (playBuf('tick', { gain: 0.5, rate: 1 })) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(1250, t);
  o.frequency.exponentialRampToValueAtTime(700, t + 0.025);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.055, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + 0.08);
}

function sRise(pan = 0) {
  if (playBuf('rise', { gain: 0.35, pan, rate: 0.9 + Math.random() * 0.2 })) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime;
  const buf = getNoiseBuf(c);

  const src = c.createBufferSource();
  src.buffer = buf;
  
  // 修复：追踪 active source
  activeSources.add(src);
  src.onended = () => activeSources.delete(src);
  
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 4;
  bp.frequency.setValueAtTime(450, t);
  bp.frequency.exponentialRampToValueAtTime(2400, t + 0.55);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.03, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
  src.connect(bp); bp.connect(g); g.connect(c.destination);
  src.start(t); src.stop(t + 0.65);
}

function sBoom(pan = 0) {
  if (boomCount >= 5) return;
  boomCount++;

  const ok = playBuf('boom', {
    gain: 0.55 + Math.random() * 0.25,
    pan,
    rate: 0.9 + Math.random() * 0.2,
  });

  if (!ok) {
    const c = audio();
    if (!c) { boomCount--; return; }
    const t = c.currentTime;

    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(70 + Math.random() * 45, t);
    o.frequency.exponentialRampToValueAtTime(26, t + 0.5);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + 0.7);

    const buf = getNoiseBuf(c);

    const src = c.createBufferSource();
    src.buffer = buf;
    
    // 修复：追踪 active source
    activeSources.add(src);
    src.onended = () => activeSources.delete(src);
    
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.9;
    lp.frequency.setValueAtTime(4200, t);
    lp.frequency.exponentialRampToValueAtTime(420, t + 0.5);
    const ng = c.createGain();
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.26, t + 0.01);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    src.connect(lp); lp.connect(ng); ng.connect(c.destination);
    src.start(t); src.stop(t + 0.8);

    const pops = 5 + Math.floor(Math.random() * 5);
    for (let i = 0; i < pops; i++) {
      const dt = 0.06 + Math.random() * 0.55;
      const at = t + dt;
      const s2 = c.createBufferSource();
      s2.buffer = buf;
      
      // 修复：追踪 active source
      activeSources.add(s2);
      s2.onended = () => activeSources.delete(s2);
      
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2200 + Math.random() * 2200;
      const g2 = c.createGain();
      const amp = 0.09 * (1 - dt * 0.8) * (0.6 + Math.random() * 0.4);
      g2.gain.setValueAtTime(0, at);
      g2.gain.linearRampToValueAtTime(Math.max(0.01, amp), at + 0.004);
      g2.gain.exponentialRampToValueAtTime(0.0001, at + 0.025 + Math.random() * 0.04);
      s2.connect(hp); hp.connect(g2); g2.connect(c.destination);
      s2.start(at); s2.stop(at + 0.1);
    }
  }

  setTimeout(() => { boomCount = Math.max(0, boomCount - 1); }, 900);
}

function textImages(text, w, h, cx, cy, cd, dpr = 1) {
  const k = textCacheKey(text, w, h, cx, cy, cd);
  const hit = tic.get(k); if (hit) return hit;

  const mw = cd ? Math.min(w*0.42,460) : Math.min(w*0.68,720);
  const fs = cd ? Math.min(mw,360) : Math.min(mw/Math.max(1,text.length),122);
  const f = `900 ${fs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;

  const cw = Math.max(1, Math.round(w * dpr));
  const ch = Math.max(1, Math.round(h * dpr));

  const sh = document.createElement('canvas');
  sh.width = cw; sh.height = ch;
  const s = sh.getContext('2d');
  if (!s) return null;
  s.scale(dpr, dpr);
  s.font = f; s.textAlign = 'center'; s.textBaseline = 'middle';
  if (cd) {
    s.fillStyle = '#FFF'; s.fillText(text,cx,cy);
    s.fillStyle = '#FFD700'; s.globalAlpha = 0.65; s.fillText(text,cx,cy); s.globalAlpha = 1;
  } else {
    const g = s.createLinearGradient(cx-fs*text.length*0.5,cy,cx+fs*text.length*0.5,cy);
    g.addColorStop(0,'#FFE8A3'); g.addColorStop(0.3,'#FFD700');
    g.addColorStop(0.65,'#FF7AB8'); g.addColorStop(1,'#B77CFF');
    s.fillStyle = g; s.fillText(text,cx,cy);
  }

  const gl = document.createElement('canvas');
  gl.width = cw; gl.height = ch;
  const gc = gl.getContext('2d');
  if (!gc) return null;
  gc.scale(dpr, dpr);
  gc.font = f; gc.textAlign = 'center'; gc.textBaseline = 'middle';
  gc.shadowColor = cd ? '#FF8A00' : '#FFB700';
  gc.shadowBlur = fs * (cd ? 0.65 : 0.55);
  gc.fillStyle = cd ? '#FF9F43' : '#FFD700';
  gc.fillText(text,cx,cy); gc.fillText(text,cx,cy);

  const r = { sharp: sh, glow: gl };
  // 新增：字体未就绪时画出的是空白字形，绝不能写进缓存（否则被永久缓存，祝福永远不显示）
  if (fontsReady) cacheSet(tic, k, r);
  return r;
}

function textPoints(text, w, h, cx, cy, cd) {
  const k = textCacheKey(text, w, h, cx, cy, cd);
  const hit = tpc.get(k); if (hit) return hit;

  const mw = cd ? Math.min(w*0.42,460) : Math.min(w*0.68,720);
  const fs = cd ? Math.min(mw,360) : Math.min(mw/Math.max(1,text.length),122);

  const maxSide = 800;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const sw = Math.max(1, Math.round(w * scale));
  const sh2 = Math.max(1, Math.round(h * scale));

  const off = document.createElement('canvas');
  off.width = sw; off.height = sh2;
  // 修复：添加 willReadFrequently 优化频繁读取
  const c = off.getContext('2d', { willReadFrequently: true });
  if (!c) return [];
  c.scale(scale, scale);
  c.fillStyle = '#fff';
  c.font = `900 ${fs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text,cx,cy);

  const d = c.getImageData(0,0,sw,sh2).data;
  
  // ========== 修复：降低 alpha 阈值，避免边缘像素被过滤 ==========
  const baseSt = cd ? 4 : 3;
  const st = Math.max(1, Math.round(baseSt * scale));
  const raw = [];
  for (let y=0; y<sh2; y+=st)
    for (let x=0; x<sw; x+=st)
      // 修复：90 改为 30，确保更多像素被采样到
      if (d[(y*sw+x)*4+3] > 30) raw.push({x: x/scale, y: y/scale});

  const lim = cd ? (w < 640 ? 140 : 220) : (w < 640 ? 320 : 480);
  let pts = raw;
  if (raw.length > lim) {
    pts = [];
    const r = raw.length / lim;
    for (let i=0; i<lim; i++) pts.push(raw[Math.floor(i*r)]);
  }
  
  // 调试日志（部署后可删除）
  if (pts.length === 0) {
    console.warn('[textPoints] 采样为 0:', text, 'fs:', fs, 'canvas:', sw, 'x', sh2);
  }
  
  // 新增：空采样结果不入缓存，字体就绪后可重新采样
  if (fontsReady && pts.length > 0) cacheSet(tpc, k, pts);
  return pts;
}

export default function DownloadPage() {
  const [apps, setApps] = useState([]);
  const [clicked, setClicked] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [cd, setCd] = useState({d:0,h:0,m:0,s:0});
  const [banner, setBanner] = useState('');
  const [isJan1, setIsJan1] = useState(false);
  const [egg, setEgg] = useState(false);
  const [previewNum, setPreviewNum] = useState(null);
  const [soundOn, setSoundOn] = useState(true);

  const canvasRef = useRef(null);
  const rootRef = useRef(null);
  const contentRef = useRef(null);
  const startedRef = useRef(false);
  const triggeredRef = useRef(false);
  const lastSecRef = useRef(-1);
  const previewRef = useRef(false);
  const previewTimers = useRef([]);
  const midnightTimers = useRef([]);
  const soundRef = useRef(true);
  // ========== 修复：单独存储 banner timer，避免被 spawnMidnight 清掉 ==========
  const bannerTimerRef = useRef(null);
  // ========== 修复：存储 flyIn 的 timer，卸载时清理 ==========
  const flyInTimers = useRef([]);
  // 新增：内容是否已强制显形（避免重复触发）
  const revealedRef = useRef(false);

  const S = useRef({
    bursts: [], mars: [], flashes: [], ripples: [], confetti: [],
    bgFw: [], textFw: [],
    nextBg: Infinity, bgLimit: 3, dense: false,
    ready: false,
    spawnText: null, spawnCount: null, spawnMidnight: null, triggerEntry: null,
  });

  const now0 = new Date();
  const newYearNum = now0.getMonth()===0 && now0.getDate()===1
    ? now0.getFullYear()
    : now0.getFullYear() + 1;

    useEffect(() => {
    // 手机端：延迟 3 秒加载声音，避免页面加载时被 iOS Safari 拦截
    const timer = setTimeout(() => {
      if (document.visibilityState === 'visible') {
        loadSounds();
      }
    }, isMobileDevice() ? 3000 : 0);
    
    const ctl = new AbortController();
    fetch('/api/apps', { signal: ctl.signal })
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setApps(d); })
      .catch(() => {});
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, []);

  // ========== 新增：兜底看门狗——即使 Canvas 的 useEffect 完全没跑起来，内容也必须显形 ==========
  useEffect(() => {
    let ticks = 0;
    const id = setInterval(() => {
      ticks++;
      const root = document.querySelector('.ny-root');
      if (!root) return;
      const hidden = Array.from(root.querySelectorAll('[data-fw]')).filter(el => getComputedStyle(el).opacity === '0');
      if (!hidden.length) { clearInterval(id); return; }
      if (ticks >= 11) {
        root.setAttribute('data-reveal', '1');
        hidden.forEach((el, i) => {
          el.style.transition = 'opacity .8s ease ' + (i * 0.05).toFixed(2) + 's';
          el.style.opacity = '1';
          el.style.transform = 'none';
          el.style.pointerEvents = 'auto';
        });
        console.warn('[烟花] 兜底显形已生效（Canvas 链路未走通）:', hidden.length, '个元素');
        clearInterval(id);
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // ========== 新增：预热中文字体，就绪后清掉此前的空采样缓存 ==========
  useEffect(() => {
    let alive = true;
    const done = () => {
      if (!alive || fontsReady) return;
      fontsReady = true;
      tpc.clear();
      tic.clear();
      console.log('[烟花] 中文字体就绪，已清空旧的空白采样缓存');
    };
    if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
      Promise.all([
        document.fonts.load('900 100px "PingFang SC"'),
        document.fonts.load('900 100px "Microsoft YaHei"'),
        document.fonts.load('900 100px "Noto Sans SC"'),
      ]).then(done).catch(done);
      setTimeout(done, 4000);
    } else {
      done();
    }
    return () => { alive = false; };
  }, []);

  useEffect(() => { soundRef.current = soundOn; }, [soundOn]);

  useEffect(() => {
    const n = new Date();
    const j = n.getMonth()===0 && n.getDate()===1;
    setIsJan1(j);
    let bannerTimer = null;
    if (j) {
      setCelebrating(true);
      setEgg(true);
      setClicked(true);
      startedRef.current = true;
      try {
        const k = `ny-${n.getFullYear()}`;
        if (!localStorage.getItem(k)) {
          localStorage.setItem(k,'1');
          const s = LUCKY[Math.floor(Math.random()*LUCKY.length)];
          setBanner(s);
          bannerTimer = setTimeout(() => setBanner(''), 9000);
        }
      } catch {}
    }
    return () => { if (bannerTimer) clearTimeout(bannerTimer); };
  }, []);

  // ==================== 修复：AudioContext 泄漏 + flyIn timer 清理 ====================
  useEffect(() => () => {
    previewTimers.current.forEach(t => clearTimeout(t));
    midnightTimers.current.forEach(t => clearTimeout(t));
    flyInTimers.current.forEach(t => clearTimeout(t));  // 新增
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);  // 新增
    cleanupAudio();
  }, []);

  // ==================== 修复：enterMidnight 添加可见性监听 + 防泄漏 ====================
  const enterMidnight = (txt) => {
    if (document.hidden) {
      const onVisible = () => {
        if (!document.hidden) {
          document.removeEventListener('visibilitychange', onVisible);
          S.current.spawnMidnight?.();
          S.current.triggerEntry?.(window.innerWidth/2, window.innerHeight*0.42, true);
        }
      };
      document.addEventListener('visibilitychange', onVisible);
      // 修复：10秒后自动清理监听器，防止泄漏
      setTimeout(() => {
        document.removeEventListener('visibilitychange', onVisible);
      }, 10000);
    }

    previewRef.current = false;
    setPreviewNum(null);
    previewTimers.current.forEach(t => clearTimeout(t));
    previewTimers.current = [];

    setCelebrating(true);
    setEgg(true);
    setClicked(true);
    setIsJan1(true);
    lastSecRef.current = -1;
    const mobile = typeof window !== 'undefined' && window.innerWidth < 640;
    S.current.dense = true;
    S.current.bgLimit = mobile ? 14 : 18;

    S.current.triggerEntry?.(window.innerWidth/2, window.innerHeight*0.42, true);

    setBanner(txt || `🎊 ${newYearNum} 新年快乐！`);
    
    // ========== 修复：banner timer 单独存储，不被 spawnMidnight 清掉 ==========
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setBanner(''), 10000);

    if (soundRef.current) {
      try {
        sBoom(-0.4);
        setTimeout(() => sBoom(0.4), 100);
        setTimeout(() => sBoom(0), 200);
      } catch {}
    }

    S.current.spawnMidnight?.();
  };

  // ==================== 修复：倒计时卡死 + 1月1日打开页面逻辑矛盾 ====================
  useEffect(() => {
    const getTarget = () => new Date(new Date().getFullYear()+1, 0, 1, 0, 0, 0);
    let target = getTarget();
    let lastR = -1;

    // ========== 修复：1月1日当天打开，直接触发庆祝，但继续显示到明年元旦的倒计时 ==========
        const initNow = new Date();
    if (initNow.getMonth() === 0 && initNow.getDate() === 1) {
      triggeredRef.current = true;
      setTimeout(() => {
        enterMidnight(`🎊 ${newYearNum} 新年快乐！`);
      }, 100);
      // 倒计时目标改为明年元旦（当前年份 + 1）
      target = new Date(initNow.getFullYear() + 1, 0, 1, 0, 0, 0);
    }

    const tick = () => {
      const diff = target.getTime() - Date.now();
      
      if (diff <= 0) {
        if (!triggeredRef.current) {
          triggeredRef.current = true;
          enterMidnight(`🎊 ${newYearNum} 新年快乐！`);
        }
        target = getTarget();
      }
      
      const s = Math.max(0, Math.floor((target.getTime() - Date.now())/1000));
      if (s !== lastR) {
        lastR = s;
        setCd({
          d: Math.floor(s/86400),
          h: Math.floor((s%86400)/3600),
          m: Math.floor((s%3600)/60),
          s: s%60,
        });
      }
      
      if (!triggeredRef.current && !previewRef.current) {
        const diff2 = target.getTime() - Date.now();
        if (diff2 <= 10000 && diff2 > 0) {
          const sec = Math.ceil(diff2/1000);
          if (sec >= 1 && sec <= 10 && sec !== lastSecRef.current && S.current.spawnCount) {
            lastSecRef.current = sec;
            S.current.dense = true;
            S.current.bgLimit = Math.max(S.current.bgLimit, 6);
            S.current.spawnCount(String(sec));
            if (soundRef.current) sTick();
          }
        }
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!egg) return;
    let c = false;
    let timer = 0;
    const tick = () => {
      if (c) return;
      if (!document.hidden && !previewRef.current && S.current.textFw.length === 0) {
        S.current.spawnText?.(BLESS[Math.floor(Math.random()*BLESS.length)]);
      }
      timer = setTimeout(tick, 2600);
    };
    timer = setTimeout(tick, 1000);
    return () => { c = true; clearTimeout(timer); };
  }, [egg]);

  const startPreview = (retry = 0) => {
    if (previewRef.current) return;
    if (!S.current.ready || !S.current.spawnCount || !S.current.triggerEntry) {
      if (retry < 5) {
        const t = setTimeout(() => startPreview(retry + 1), 120);
        previewTimers.current.push(t);
      }
      return;
    }

    previewRef.current = true;
    previewTimers.current.forEach(t => clearTimeout(t));
    previewTimers.current = [];
    midnightTimers.current.forEach(t => clearTimeout(t));
    midnightTimers.current = [];

    audio();
    loadSounds();
    setClicked(true);
    setCelebrating(false);
    setEgg(false);
    setPreviewNum(10);
    S.current.dense = true;
    S.current.bgLimit = 6;
    S.current.triggerEntry(window.innerWidth/2, window.innerHeight*0.42, true);

    const fire = (n) => {
      setPreviewNum(n);
      S.current.dense = true;
      S.current.bgLimit = 6;
      S.current.spawnCount?.(String(n));
      if (soundRef.current) sTick();
    };

    fire(10);
    for (let i=1; i<=9; i++) {
      const num = 10 - i;
      const id = setTimeout(() => {
        if (previewRef.current) fire(num);
      }, i*1000);
      previewTimers.current.push(id);
    }
    const end = setTimeout(() => {
      if (!previewRef.current) return;
      previewRef.current = false;
      setPreviewNum(null);
      enterMidnight(`🎊 ${newYearNum} 新年快乐！`);
    }, 10000);
    previewTimers.current.push(end);
  };

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    let W = window.innerWidth;
    let H = window.innerHeight;

    // 修复：resize 不清空粒子，但清空进行中的文字烟花避免位置错乱
    let resizeTimer = null;
    const resize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        W = window.innerWidth;
        H = window.innerHeight;
        cv.width = W * dpr;
        cv.height = H * dpr;
        cv.style.width = W + 'px';
        cv.style.height = H + 'px';
        ctx.setTransform(dpr,0,0,dpr,0,0);
        // 手机端：不清空进行中的烟花，避免滚动时消失
        if (!isMobileDevice()) {
          tpc.clear();
          tic.clear();
          S.current.textFw.length = 0;
        }
      }, 300);
    };
    // ========== 新增：首帧同步设定画布尺寸 ==========
    // 原来 resize() 内部有 300ms 防抖，导致首屏前 300ms 画布缓冲区仍是
    // 默认的 300x150，粒子全部画在小角外面 —— 手机上表现为整屏空白。
    const applySize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.max(1, Math.round(W * dpr));
      cv.height = Math.max(1, Math.round(H * dpr));
      cv.style.width = W + 'px';
      cv.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    applySize();
    resize();
    window.addEventListener('resize', resize);
    // 新增：横竖屏切换时立即重设尺寸（不等防抖）
    const onOrient = () => {
      applySize();
      setTimeout(applySize, 200);
      setTimeout(applySize, 600);
    };
    window.addEventListener('orientationchange', onOrient);

    S.current.nextBg = performance.now() + 300;
    const ease = t => 1 - Math.pow(1-t, 3);
    const isMobile = () => W < 640;

    const mkMain = (x, y) => {
      const arr = [];
      const m = PAL[Math.floor(Math.random()*PAL.length)];
      const cnt = isMobile() ? 18 : 26;
      for (let i=0; i<cnt; i++) {
        const a = Math.PI*2*i/cnt + Math.random()*0.2;
        const sp = 3 + Math.random()*1.6;
        arr.push({
          x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp-0.3,
          alpha: 1, decay: 0.011+Math.random()*0.01,
          color: Math.random()<0.35 ? PAL[Math.floor(Math.random()*PAL.length)] : m,
          size: 2+Math.random()*1.4,
          gravity: 0.035, drag: 0.988,
          trailLen: 3, trail: [],
        });
      }
      for (let i=0; i<6; i++) {
        const a = Math.PI*2*i/6 + Math.random()*0.4;
        const sp = 0.8 + Math.random()*0.6;
        arr.push({
          x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp,
          alpha: 1, decay: 0.035+Math.random()*0.015,
          color: '#FFFFFF', size: 2,
          gravity: 0.02, drag: 0.95, trailLen: 0, trail: [],
        });
      }
      return arr;
    };

    const mkBg = (x, y, kind) => {
      const m = PAL[Math.floor(Math.random()*PAL.length)];
      const s2 = PAL[Math.floor(Math.random()*PAL.length)];
      const arr = [];
      const mobile = isMobile();
      const add = (a, sp, col, sz, dec, tl, gr, dr) =>
        arr.push({ x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, alpha:1, decay:dec, color:col, size:sz, gravity:gr, drag:dr, trailLen:tl, trail:[] });

      if (kind === 'peony') {
        const layers = mobile
          ? [[10,4.6,2.2,0.013,3],[8,3.2,1.8,0.014,2],[6,2.0,1.6,0.015,1]]
          : [[14,4.6,2.4,0.013,3],[12,3.2,2.0,0.014,2],[10,2.0,1.8,0.015,1]];
        layers.forEach(([n,sp,sz,dec,tl],li)=>{
          for (let i=0; i<n; i++) {
            const a = Math.PI*2*i/n + Math.random()*0.14;
            add(a, sp*(0.92+Math.random()*0.16), li===0?(Math.random()<0.75?m:s2):m, sz+Math.random()*0.8, dec+Math.random()*0.006, tl, 0.03, 0.984);
          }
        });
      } else if (kind === 'chrys') {
        const cnt = mobile ? 22 : 32;
        for (let i=0; i<cnt; i++) {
          const a = Math.PI*2*i/cnt + Math.random()*0.12;
          add(a, 2.8+Math.random()*2.2, Math.random()<0.65?m:'#fff', 1.8+Math.random()*0.9, 0.01+Math.random()*0.006, 4, 0.036, 0.986);
        }
      } else if (kind === 'willow') {
        const cnt = mobile ? 18 : 26;
        for (let i=0; i<cnt; i++) {
          const a = Math.PI*2*i/cnt + Math.random()*0.18;
          add(a, 2.2+Math.random()*1.4, Math.random()<0.85?'#FFD700':'#FFF2A6', 1.7+Math.random()*0.9, 0.008+Math.random()*0.006, 5, 0.064, 0.992);
        }
      } else if (kind === 'heart') {
        const cnt = mobile ? 22 : 30;
        for (let i=0; i<cnt; i++) {
          const t = Math.PI*2*i/cnt;
          const hx = 16*Math.pow(Math.sin(t),3);
          const hy = -(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));
          const sc = 0.24+Math.random()*0.03;
          arr.push({
            x, y, vx: hx*sc, vy: hy*sc,
            alpha: 1, decay: 0.012+Math.random()*0.005,
            color: Math.random()<0.72?'#FF3B5C':'#FF7AB8',
            size: 1.8+Math.random()*0.8,
            gravity: 0.022, drag: 0.986, trailLen: 3, trail: [],
          });
        }
      } else {
        const cnt = mobile ? 18 : 26;
        for (let i=0; i<cnt; i++) {
          const a = Math.PI*2*i/cnt;
          add(a, 4.4, i%2===0?m:s2, 1.9+Math.random()*0.6, 0.014+Math.random()*0.004, 2, 0.024, 0.988);
        }
      }

      for (let i=0; i<6; i++) {
        const a = Math.PI*2*i/6 + Math.random()*0.3;
        add(a, 0.7+Math.random()*0.5, '#fff', 2, 0.032+Math.random()*0.015, 0, 0.02, 0.95);
      }
      return arr;
    };

    const pushBg = (sx, sy, tx, ty, dur, kind) => {
      const pan = ((sx / W) - 0.5) * 1.4;
      S.current.bgFw.push({
        sx, sy, tx, ty, re: 0, rd: dur,
        color: PAL[Math.floor(Math.random()*PAL.length)],
        kind, ex: false, exAt: 0, pts: [], trail: [],
        iAt: 0, iDone: false,
        iColor: PAL[Math.floor(Math.random()*PAL.length)],
        pan,
      });
      if (soundRef.current) {
        try { sRise(pan); } catch {}
      }
    };

    const spawnBg = () => {
      if (S.current.bgFw.length >= S.current.bgLimit) return;
      const kinds = ['peony','chrys','willow','ring','heart'];
      const kind = kinds[Math.floor(Math.random()*kinds.length)];
      const sx = W*(0.12+Math.random()*0.76);
      pushBg(
        sx, H+10,
        sx+(Math.random()-0.5)*180,
        H*(0.14+Math.random()*0.26),
        0.65+Math.random()*0.3,
        kind
      );
    };

    // ========== 修复：flyIn timer 追踪，卸载时清理 ==========
    const flyIn = (el, lx, ly) => {
      const r = el.getBoundingClientRect();
      const dx = lx - (r.left + r.width/2);
      const dy = ly - (r.top + r.height/2);
      el.style.willChange = 'transform, opacity';
      el.style.transformOrigin = '50% 50%';
      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx}px,${dy}px,0) scale(0.15)`;
      el.style.opacity = '0';
      el.style.position = 'relative';
      el.style.zIndex = '10';
      el.style.pointerEvents = 'auto';
      void el.offsetHeight;
      requestAnimationFrame(() => {
        el.style.transition = 'transform 2s cubic-bezier(0.22,1,0.36,1), opacity 1.2s ease-out';
        el.style.transform = 'translate3d(0,0,0) scale(1)';
        el.style.opacity = '1';
      });
      const t = setTimeout(() => { 
        el.style.willChange='auto'; 
        el.style.zIndex=''; 
      }, 2100);
      flyInTimers.current.push(t);
    };

    // ==================== 新增：诊断变量与内容强制显形（与 Canvas 解耦） ====================
    let errCount = 0;
    const diag = { w: 0, h: 0, dpr: dpr, frames: 0, errors: 0, hidden: -1, ticks: 0, revealed: false, lastError: '' };
    if (typeof window !== 'undefined') window.__nyDiag = diag;

    // 元凶修复：页面所有内容（标题/卡片/倒计时/资源/页脚）都带 data-fw，而 CSS 里
    // [data-fw]{opacity:0}，原本只有粒子飞到位触发 flyIn 才会显形。
    // 一旦 Canvas 初始化失败、渲染帧抛错、或触摸判定未命中，整页就永远停在一片黑。
    // 这里提供与烟花完全无关的兜底显形通道。
    const revealAll = (reason) => {
      if (revealedRef.current) return;
      revealedRef.current = true;
      diag.revealed = true;
      const root = rootRef.current;
      if (root) root.setAttribute('data-reveal', '1');
      const list = Array.from(contentRef.current ? contentRef.current.querySelectorAll('[data-fw]') : []);
      list.forEach((el, i) => {
        const d = (i * 0.06).toFixed(2);
        el.style.transition = 'opacity .8s ease ' + d + 's, transform .8s ease ' + d + 's';
        el.style.opacity = '1';
        el.style.transform = 'none';
        el.style.pointerEvents = 'auto';
      });
      console.warn('[烟花] 内容已强制显形，原因:', reason, '元素数:', list.length);
      try { clearInterval(watchdog); } catch (e) {}
    };

    // ==================== 修复：BLESS 改字后烟花消失的核心修复 ====================
    const spawnTextBase = (text, isCd) => {
      const cx = isCd ? W*0.5 : W*(0.3+Math.random()*0.4);
      const cy = isCd ? H*0.36 : H*(0.18+Math.random()*0.14);
      let pts = textPoints(text, W, H, cx, cy, isCd);
      
    // ========== 核心修复：采样失败/点太少时，用随机点兜底 ==========
      const mobile = isMobileDevice();
      const minPts = isCd ? (mobile ? 20 : 30) : (mobile ? 50 : 80);
      if (!pts.length || pts.length < minPts) {
        console.warn('[烟花] 文字采样不足，使用随机兜底:', text, 'pts:', pts.length);
        const fallbackCount = isCd 
          ? (mobile ? 80 : 120) 
          : (mobile ? 140 : 260);
        pts = [];
        const spreadX = isCd ? W*0.25 : W*0.35;
        const spreadY = isCd ? H*0.12 : H*0.18;
        for (let i = 0; i < fallbackCount; i++) {
          pts.push({
            x: cx + (Math.random()-0.5) * spreadX,
            y: cy + (Math.random()-0.5) * spreadY,
          });
        }
      }
      // ================================================================

      if (isCd) {
        [[-W*0.24, H*0.04], [W*0.24, H*0.04]].forEach(([ox,oy]) => {
          const sx = Math.max(20, Math.min(W-20, cx+ox));
          pushBg(sx, H+10, sx+(Math.random()-0.5)*80, Math.max(70, cy+oy),
            0.55+Math.random()*0.15,
            Math.random()<0.5?'peony':'chrys');
        });
      } else {
        [[-W*0.26,-H*0.02],[W*0.26,-H*0.02],[0,-H*0.12]].forEach(([ox,oy]) => {
          const sx = Math.max(20, Math.min(W-20, cx+ox));
          pushBg(sx, H+10, sx+(Math.random()-0.5)*80, Math.max(70, cy+oy),
            0.85+Math.random()*0.2,
            'peony');
        });
      }

      const particles = pts.map(pt => {
        const sx = pt.x + (Math.random()-0.5)*(isCd?40:60);
        const sy = H + 20 + Math.random()*60;
        return {
          sx, sy,
          cx: sx + (pt.x-sx)*(isCd?0.5:0.55) + (Math.random()-0.5)*(isCd?40:90),
          cy: H*(isCd?0.52:0.42) + (Math.random()-0.5)*60,
          tx: pt.x, ty: pt.y, el: 0,
          dur: isCd ? 0.38+Math.random()*0.16 : 1.3+Math.random()*0.35,
          delay: Math.random()*(isCd?0.06:0.35),
          color: isCd
            ? (Math.random()<0.65?'#FFF':'#FFD700')
            : (Math.random()<0.55?'#FFE8A3':PAL[Math.floor(Math.random()*PAL.length)]),
          size: isCd ? 1.9+Math.random()*0.9 : 1.5+Math.random()*0.9,
          trail: [],
          trailLen: isCd ? 4 : 5+Math.floor(Math.random()*4),
        };
      });

      const sparks = [];
      if (!isCd) {
        const sparkCnt = isMobile() ? 70 : 130;
        for (let i=0; i<sparkCnt; i++) {
          const p = pts[Math.floor(Math.random()*pts.length)];
          sparks.push({
            bx: p.x, by: p.y, ph: Math.random()*Math.PI*2,
            color: Math.random()<0.55?'#FFE8A3':PAL[Math.floor(Math.random()*PAL.length)],
            size: 1.1+Math.random()*1.1,
            speed: 0.45+Math.random()*0.35,
          });
        }
      }

      // ========== 修复：只清空同类型的 textFw，避免倒计时清空祝福语 ==========
      S.current.textFw = S.current.textFw.filter(tf => tf.isCd !== isCd);
      // ===================================================================
      
      S.current.textFw.push({
        particles, dusts: [], fades: [], sparks,
        fadeInit: false, lastAmb: 0,
        bornAt: performance.now(),
        text, cx, cy, isCd,
      });

      S.current.flashes.push({
        x: cx, y: H*(isCd?0.45:0.55),
        color: '#FFFFFF', bornAt: performance.now(),
        life: isCd?0.45:0.9, size: isCd?90:130,
      });

      S.current.nextBg = performance.now() + (isCd?220:800);
      if (isCd) {
        S.current.dense = true;
        S.current.bgLimit = Math.max(S.current.bgLimit, 6);
      }
    };

    const triggerEntry = (cx, cy, force) => {
      if (!force && startedRef.current) return;
      startedRef.current = true;

      S.current.flashes.push({ x:cx, y:cy, color:'#FFF', bornAt:performance.now(), life:0.55, size:90 });
      S.current.bursts.push(...mkMain(cx, cy));

      if (force) {
        S.current.dense = true;
        S.current.bgLimit = Math.max(S.current.bgLimit, 6);
        for (let k=0; k<3; k++) {
          const sx = W*(0.25+k*0.25+(Math.random()-0.5)*0.08);
          pushBg(
            sx, H+10,
            sx+(Math.random()-0.5)*100,
            H*(0.2+Math.random()*0.12),
            0.55+Math.random()*0.15,
            k===1?'heart':(k===0?'peony':'chrys')
          );
        }
      }

      const els = Array.from(contentRef.current?.querySelectorAll('[data-fw]') || []);
      const n = Math.max(1, els.length);
      els.forEach((el, i) => {
        const angle = Math.PI*2*i/n + (Math.random()-0.5)*0.12;
        const dist = 100 + Math.random()*90;
        const lx = Math.max(30, Math.min(W-30, cx+Math.cos(angle)*dist));
        const ly = Math.max(40, Math.min(H-40, cy+Math.sin(angle)*dist));
        S.current.mars.push({
          sx: cx+(Math.random()-0.5)*10,
          sy: cy+(Math.random()-0.5)*10,
          cx: (cx+lx)/2+(Math.random()-0.5)*24,
          cy: (cy+ly)/2-16-Math.random()*20,
          tx: lx, ty: ly, el: 0, dur: 1.1+Math.random()*0.3, delay: i*0.04,
          color: PAL[Math.floor(Math.random()*PAL.length)],
          size: 5, trail: [], targetEl: el, isMain: true, idx: i,
        });
      });

      S.current.nextBg = performance.now() + 120;
    };

    const spawnMidnight = () => {
      const mobile = isMobile();
      S.current.dense = true;
      S.current.bgLimit = mobile ? 14 : 18;
      const now = performance.now();
      S.current.nextBg = now + 20;
      const cx = W/2, cy = H*0.36;

      for (let k = 0; k < 3; k++) {
        const ex = W * (0.28 + k * 0.22) + (Math.random() - 0.5) * 60;
        const ey = H * (0.22 + Math.random() * 0.14);
        const kind = k === 1 ? 'heart' : (k === 0 ? 'peony' : 'chrys');
        S.current.bursts.push(...mkBg(ex, ey, kind));
        S.current.flashes.push({ x: ex, y: ey, color: '#FFF7D6', bornAt: now, life: 0.6, size: 140 });
      }
      S.current.flashes.push({ x: cx, y: cy, color: '#FFF7D6', bornAt: now, life: 1.0, size: 320 });

      S.current.ripples.push({ x:cx, y:cy, color:'#FFE8A3', bornAt:now, life:1.8, maxR:Math.max(W,H)*0.55 });
      setTimeout(() => S.current.ripples.push({
        x:cx, y:cy, color:'#FFB7C5', bornAt:performance.now(), life:1.6, maxR:Math.max(W,H)*0.45
      }), 180);

      const cfCount = mobile ? 60 : 200;
      for (let i=0; i<cfCount; i++) {
        S.current.confetti.push({
          x: Math.random()*W,
          y: -20-Math.random()*H*0.3,
          vx: (Math.random()-0.5)*30,
          vy: 40+Math.random()*90,
          size: 2+Math.random()*4,
          rot: Math.random()*Math.PI*2,
          vr: (Math.random()-0.5)*6,
          color: Math.random()<0.5?PAL[Math.floor(Math.random()*PAL.length)]:'#FFE8A3',
          life: 5+Math.random()*4,
          bornAt: now,
          sway: Math.random()*Math.PI*2,
        });
      }

      // 修复：只清理烟花 timers，不碰 banner timer（banner timer 现在单独存储）
      midnightTimers.current.forEach(t => clearTimeout(t));
      midnightTimers.current = [];
      const timers = [];

            const salvo = isMobileDevice()
        ? [
            [0.2,'willow',0], [0.5,'peony',60], [0.8,'willow',120],
            [0.65,'heart',260], [0.5,'chrys',420]
          ]
        : [
            [0.2,'willow',0],   [0.5,'peony',60],   [0.8,'willow',120],
            [0.35,'chrys',180], [0.65,'heart',260], [0.5,'ring',340],
            [0.15,'peony',420], [0.85,'chrys',480], [0.3,'heart',560],
            [0.7,'willow',640], [0.5,'chrys',720],  [0.25,'ring',800],
          ];
      salvo.forEach(([px, kind, dl]) => {
        timers.push(setTimeout(() => {
          const sx = W*px;
          pushBg(
            sx, H+10,
            sx+(Math.random()-0.5)*160,
            H*(0.16+Math.random()*0.2),
            0.65+Math.random()*0.22,
            kind
          );
        }, dl));
      });

      spawnTextBase('新年快乐', false);

      const bgCount = mobile ? 24 : 36;
      for (let i=0; i<bgCount; i++) {
        timers.push(setTimeout(() => {
          if (S.current.bgFw.length < S.current.bgLimit) spawnBg();
        }, 500+i*420));
      }

      timers.push(setTimeout(() => {
        S.current.dense = false;
        S.current.bgLimit = mobile ? 6 : 8;
        S.current.nextBg = performance.now() + 300;
      }, 20000));

      midnightTimers.current = timers;
    };

    // ========== 新增：看门狗——不再依赖用户点击，也允许入场动画失败 ========== 
    let watchTicks = 0;
    const watchdog = setInterval(() => {
      watchTicks++;
      diag.ticks = watchTicks;
      diag.w = W; diag.h = H;
      const list = Array.from(contentRef.current ? contentRef.current.querySelectorAll('[data-fw]') : []);
      const hidden = list.filter(el => getComputedStyle(el).opacity === '0');
      diag.hidden = hidden.length;
      if (!list.length) return;
      if (!hidden.length) { clearInterval(watchdog); return; }
      if (watchTicks === 4) {
        console.warn('[烟花] 4 秒仍未入场，自动触发一次烟花入场');
        try { triggerEntry(W / 2, H * 0.42, true); } catch (e) { console.warn('[烟花] 自动入场失败:', e); }
        setClicked(true);
      }
      if (watchTicks >= 9) revealAll('watchdog-timeout');
    }, 1000);

    S.current.spawnText = t => spawnTextBase(t, false);
    S.current.spawnCount = n => spawnTextBase(n, true);
    S.current.spawnMidnight = spawnMidnight;
    S.current.triggerEntry = triggerEntry;
    S.current.ready = true;

    if (startedRef.current) {
      triggerEntry(W / 2, H * 0.42, true);
    }

      const onDown = (e) => {
      const target = e.target;
      if (target && target.closest && target.closest('button, a')) return;
      
      // 手机端：触摸时只在"轻点"时触发，滑动不触发
      if (e.pointerType === 'touch') {
        const startX = e.clientX;
        const startY = e.clientY;
        const startTime = Date.now();
        
        const onUp = (upEvent) => {
          window.removeEventListener('pointerup', onUp);
          const dx = Math.abs(upEvent.clientX - startX);
          const dy = Math.abs(upEvent.clientY - startY);
          const dt = Date.now() - startTime;
          
          // 位移小于 10px 且时间小于 300ms 才算点击
          // 修复：iOS Safari 上轻点位移/时长抖动较大，阈值过严会完全点不出来
          if (dx < 14 && dy < 14 && dt < 600) {
            audio();
            const r = cv.getBoundingClientRect();
            const x = upEvent.clientX - r.left;
            const y = upEvent.clientY - r.top;
            
            if (!startedRef.current) {
              setClicked(true);
              triggerEntry(x, y);
            } else if (previewRef.current) {
              S.current.bursts.push(...mkMain(x, y));
              S.current.flashes.push({ x, y, color:'#FFF', bornAt:performance.now(), life:0.4, size:70 });
            }
          }
        };
        window.addEventListener('pointerup', onUp);
        return;
      }
      
      // 鼠标/触控笔：直接触发
      audio();
      const r = cv.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;

      if (!startedRef.current) {
        setClicked(true);
        triggerEntry(x, y);
        return;
      }
      if (previewRef.current) {
        S.current.bursts.push(...mkMain(x, y));
        S.current.flashes.push({ x, y, color:'#FFF', bornAt:performance.now(), life:0.4, size:70 });
      }
    };
    window.addEventListener('pointerdown', onDown);

    let raf = 0;
    let stop = false;
    let last = performance.now();
    // 新增：切回前台重置时间基准，避免 dt 突跳让粒子瞬移/闪烁
    const onVis = () => { if (!document.hidden) last = performance.now(); };
    document.addEventListener('visibilitychange', onVis);

    const loop = (now) => {
      if (stop) return;
      try {
      
      const dt = Math.min(0.05, (now-last)/1000);
      last = now;

      ctx.clearRect(0,0,W,H);
      ctx.globalCompositeOperation = 'lighter';

      if (now >= S.current.nextBg) {
        spawnBg();
        S.current.nextBg =
          now + (S.current.dense?240:680) + Math.random()*(S.current.dense?220:480);
      }

      for (let i=S.current.ripples.length-1; i>=0; i--) {
        const r = S.current.ripples[i];
        const age = (now-r.bornAt)/1000;
        if (age > r.life) { S.current.ripples.splice(i,1); continue; }
        const t = age/r.life;
        ctx.globalAlpha = (1-t)*0.7;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3*(1-t)+0.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.maxR*ease(t), 0, Math.PI*2);
        ctx.stroke();
      }

      for (let i=S.current.bgFw.length-1; i>=0; i--) {
        const fw = S.current.bgFw[i];

        if (!fw.ex) {
          fw.re += dt;
          const t = Math.min(1, fw.re/fw.rd);
          const e = ease(t);
          const x = fw.sx + (fw.tx-fw.sx)*e;
          const y = fw.sy + (fw.ty-fw.sy)*e;

          fw.trail.push({x,y});
          if (fw.trail.length > 5) fw.trail.shift();

          ctx.globalAlpha = 0.95;
          ctx.strokeStyle = fw.color;
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          if (fw.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(fw.trail[0].x, fw.trail[0].y);
            for (let j=1; j<fw.trail.length; j++) ctx.lineTo(fw.trail[j].x, fw.trail[j].y);
            ctx.stroke();
          }

          ctx.globalAlpha = 1;
          ctx.fillStyle = '#FFF8DC';
          ctx.beginPath();
          ctx.arc(x, y, 2.6, 0, Math.PI*2);
          ctx.fill();

          if (t >= 1) {
            fw.ex = true;
            fw.exAt = now;
            fw.iAt = now+300;
            fw.pts = mkBg(fw.tx, fw.ty, fw.kind);
            S.current.flashes.push({
              x:fw.tx, y:fw.ty, color:fw.color, bornAt:now, life:0.4, size:70
            });
            if (soundRef.current) sBoom(fw.pan);
          }
        } else {
          const age = (now-fw.exAt)/1000;
          if (age > 1.6) { S.current.bgFw.splice(i,1); continue; }

          if (!fw.iDone && now >= fw.iAt) {
            fw.iDone = true;
            const innerCnt = isMobile() ? 6 : 10;
            for (let k=0; k<innerCnt; k++) {
              const a = Math.PI*2*k/innerCnt + Math.random()*0.2;
              const sp = 1.4+Math.random()*1.2;
              fw.pts.push({
                x:fw.tx, y:fw.ty,
                vx:Math.cos(a)*sp, vy:Math.sin(a)*sp,
                alpha:1, decay:0.022+Math.random()*0.01,
                color:fw.iColor, size:1.8+Math.random()*0.7,
                gravity:0.025, drag:0.97, trailLen:2, trail:[],
              });
            }
          }

          for (const p of fw.pts) {
            if (p.alpha <= 0) continue;
            p.vy += p.gravity;
            p.vx *= p.drag;
            p.vy *= p.drag;
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= p.decay;
            if (p.alpha <= 0) continue;

            if (p.trailLen > 0) {
              p.trail.push({x:p.x, y:p.y});
              if (p.trail.length > p.trailLen) p.trail.shift();
            }

            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.fillStyle = p.color;

            if (p.trailLen > 0 && p.trail.length > 1) {
              ctx.strokeStyle = p.color;
              ctx.lineWidth = p.size*0.75;
              ctx.beginPath();
              ctx.moveTo(p.trail[0].x, p.trail[0].y);
              for (let j=1; j<p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
              ctx.stroke();
            }

            ctx.fillRect(p.x-p.size, p.y-p.size, p.size*2, p.size*2);
          }
        }
      }

      for (let i=S.current.textFw.length-1; i>=0; i--) {
        const tf = S.current.textFw[i];
        const age = (now-tf.bornAt)/1000;
        const isCd = tf.isCd;
        const flyEnd = isCd ? 0.42 : 1.5;
        const crossEnd = isCd ? 0.60 : 2.0;
        const stableEnd = isCd ? 0.88 : 4.8;
        const fadeEnd = isCd ? 1.12 : 6.5;

        if (age > fadeEnd) { S.current.textFw.splice(i,1); continue; }

        const crossT = age < flyEnd ? 0 : age < crossEnd ? (age-flyEnd)/(crossEnd-flyEnd) : 1;
        const fadeOutT = age > stableEnd ? Math.max(0, 1-(age-stableEnd)/(fadeEnd-stableEnd)) : 1;
        const pA = 1-crossT;

        if (pA > 0.01) {
          for (const p of tf.particles) {
            if (p.delay > 0) { p.delay -= dt; continue; }
            p.el += dt;
            const t = Math.min(1, p.el/p.dur);
            const e = ease(t);
            const x = (1-e)*(1-e)*p.sx + 2*(1-e)*e*p.cx + e*e*p.tx;
            const y = (1-e)*(1-e)*p.sy + 2*(1-e)*e*p.cy + e*e*p.ty;

            p.trail.push({x,y});
            if (p.trail.length > p.trailLen) p.trail.shift();

            ctx.globalAlpha = pA*0.95;
            ctx.strokeStyle = p.color;
            ctx.fillStyle = p.color;
            ctx.lineCap = 'round';
            ctx.lineWidth = p.size*0.75;

            if (p.trail.length > 1) {
              ctx.beginPath();
              ctx.moveTo(p.trail[0].x, p.trail[0].y);
              for (let j=1; j<p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
              ctx.stroke();
            }

            ctx.fillRect(x-p.size, y-p.size, p.size*2, p.size*2);
          }
        }

        if (age > flyEnd) {
          const imgs = textImages(tf.text, W, H, tf.cx, tf.cy, isCd, dpr);
          if (imgs) {
            const cross = age < crossEnd ? Math.pow((age-flyEnd)/(crossEnd-flyEnd), 1.6) : 1;
            const breath = isCd ? 0.95 : 0.42+0.12*Math.sin((now-tf.bornAt)/680);
            const vis = Math.min(cross, fadeOutT);

            ctx.globalAlpha = breath*vis;
            ctx.drawImage(imgs.glow, 0, 0, W, H);

            ctx.globalAlpha = (isCd?0.9:0.45)*vis;
            ctx.drawImage(imgs.sharp, 0, 0, W, H);
          }
        }

        if (!isCd) {
          if (age > crossEnd) {
            const vis = Math.min(crossT, fadeOutT);
            for (const s of tf.sparks) {
              const wx = Math.sin((now/620)*s.speed+s.ph)*6;
              const wy = Math.cos((now/740)*s.speed+s.ph)*4;
              const x = s.bx+wx;
              const y = s.by+wy;

              ctx.globalAlpha = vis*0.55;
              ctx.strokeStyle = s.color;
              ctx.lineWidth = s.size*0.7;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(x-wx*0.55, y-wy*0.55);
              ctx.lineTo(x, y);
              ctx.stroke();

              ctx.fillStyle = s.color;
              ctx.fillRect(x-s.size, y-s.size, s.size*2, s.size*2);
            }
          }

          if (age > crossEnd && age < stableEnd && now - tf.lastAmb > 320) {
            tf.lastAmb = now;
            for (let k=0; k<2; k++) {
              const p = tf.particles[Math.floor(Math.random()*tf.particles.length)];
              tf.dusts.push({
                x: p.tx+(Math.random()-0.5)*8,
                y: p.ty+(Math.random()-0.5)*8,
                vx: (Math.random()-0.5)*12,
                vy: -10-Math.random()*16,
                size: 1.2+Math.random()*1.2,
                bornAt: now,
                life: 1.6+Math.random()*1.4,
                color: Math.random()<0.7?'#FFE8A3':PAL[Math.floor(Math.random()*PAL.length)],
                ph: Math.random()*Math.PI*2,
              });
            }
          }

          for (let k=tf.dusts.length-1; k>=0; k--) {
            const sd = tf.dusts[k];
            const sa = (now-sd.bornAt)/1000;
            if (sa > sd.life) { tf.dusts.splice(k,1); continue; }
            const t = sa/sd.life;
            const sway = Math.sin(sd.ph+sa*2)*5;
            const x = sd.x + sd.vx*sa + sway;
            const y = sd.y + sd.vy*sa + sa*sa*2.4;

            ctx.globalAlpha = Math.sin(t*Math.PI)*0.65;
            ctx.strokeStyle = sd.color;
            ctx.lineWidth = sd.size*0.7;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x-sd.vx*0.06, y-sd.vy*0.06);
            ctx.stroke();

            ctx.fillStyle = sd.color;
            ctx.fillRect(x-sd.size, y-sd.size, sd.size*2, sd.size*2);
          }

          if (age > stableEnd) {
            if (!tf.fadeInit) {
              tf.fadeInit = true;
              const cnt = Math.min(isMobile() ? 100 : 180, tf.particles.length);
              for (let k=0; k<cnt; k++) {
                const p = tf.particles[Math.floor(Math.random()*tf.particles.length)];
                tf.fades.push({
                  x: p.tx, y: p.ty,
                  vx: (Math.random()-0.5)*26,
                  vy: -6-Math.random()*20,
                  size: 1.2+Math.random()*1.2,
                  color: Math.random()<0.7?'#FFE8A3':PAL[Math.floor(Math.random()*PAL.length)],
                  trail: [],
                });
              }
            }

            const fadeT = (age-stableEnd)/(fadeEnd-stableEnd);
            const drag = Math.pow(0.958, dt*60);

            for (const fp of tf.fades) {
              fp.vx *= drag;
              fp.vy = fp.vy*drag + 14*dt;
              fp.x += fp.vx*dt*2.1;
              fp.y += fp.vy*dt*2.1;
              fp.trail.push({x:fp.x, y:fp.y});
              if (fp.trail.length > 4) fp.trail.shift();

              ctx.globalAlpha = Math.max(0, (1-fadeT)*0.85);
              ctx.strokeStyle = fp.color;
              ctx.fillStyle = fp.color;
              ctx.lineWidth = fp.size*0.75;
              ctx.lineCap = 'round';

              if (fp.trail.length > 1) {
                ctx.beginPath();
                ctx.moveTo(fp.trail[0].x, fp.trail[0].y);
                for (let j=1; j<fp.trail.length; j++) ctx.lineTo(fp.trail[j].x, fp.trail[j].y);
                ctx.stroke();
              }

              ctx.fillRect(fp.x-fp.size, fp.y-fp.size, fp.size*2, fp.size*2);
            }
          }
        }
      }

      for (let i=S.current.bursts.length-1; i>=0; i--) {
        const p = S.current.bursts[i];
        p.vy += p.gravity;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > H+40) { S.current.bursts.splice(i,1); continue; }

        if (p.trailLen > 0) {
          p.trail.push({x:p.x, y:p.y});
          if (p.trail.length > p.trailLen) p.trail.shift();
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;

        if (p.trailLen > 0 && p.trail.length > 1) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size*0.75;
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let j=1; j<p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
          ctx.stroke();
        }

        ctx.fillRect(p.x-p.size, p.y-p.size, p.size*2, p.size*2);
      }

      for (let i=S.current.mars.length-1; i>=0; i--) {
        const m = S.current.mars[i];
        if (m.delay > 0) { m.delay -= dt; continue; }
        m.el += dt;
        const t = Math.min(1, m.el/m.dur);
        const e = ease(t);
        const x = (1-e)*(1-e)*m.sx + 2*(1-e)*e*m.cx + e*e*m.tx;
        const y = (1-e)*(1-e)*m.sy + 2*(1-e)*e*m.cy + e*e*m.ty;

        m.trail.push({x,y});
        if (m.trail.length > 10) m.trail.shift();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = m.color;
        ctx.fillStyle = m.color;
        ctx.lineWidth = m.size;
        ctx.lineCap = 'round';

        if (m.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(m.trail[0].x, m.trail[0].y);
          for (let j=1; j<m.trail.length; j++) ctx.lineTo(m.trail[j].x, m.trail[j].y);
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(x, y, m.size, 0, Math.PI*2);
        ctx.fill();

        if (t >= 1) {
          S.current.flashes.push({
            x: m.tx, y: m.ty, color: m.color, bornAt: now,
            life: m.isMain?0.9:0.6, size: m.isMain?30:20,
          });
          if (m.isMain && m.targetEl) flyIn(m.targetEl, m.tx, m.ty);
          S.current.mars.splice(i,1);
        }
      }

      for (let i=S.current.flashes.length-1; i>=0; i--) {
        const f = S.current.flashes[i];
        const age = (now-f.bornAt)/1000;
        if (age > f.life) { S.current.flashes.splice(i,1); continue; }
        const p = age/f.life;
        const r = f.size*(0.2+p*0.9);
        const alpha = 1-p;

        ctx.globalAlpha = alpha*0.28;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r, 0, Math.PI*2);
        ctx.fill();

        ctx.globalAlpha = alpha*0.8;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r*0.35, 0, Math.PI*2);
        ctx.fill();
      }

      for (let i=S.current.confetti.length-1; i>=0; i--) {
        const cf = S.current.confetti[i];
        const age = (now-cf.bornAt)/1000;
        if (age > cf.life) { S.current.confetti.splice(i,1); continue; }

        cf.vy += 18*dt;
        cf.x += (cf.vx + Math.sin(cf.sway+age*3)*18)*dt;
        cf.y += cf.vy*dt;
        cf.rot += cf.vr*dt;

        const alpha = age > cf.life-1.5 ? Math.max(0,(cf.life-age)/1.5) : 1;
        ctx.globalAlpha = alpha;
        ctx.save();
        ctx.translate(cf.x, cf.y);
        ctx.rotate(cf.rot);
        ctx.fillStyle = cf.color;
        ctx.fillRect(-cf.size/2, -cf.size, cf.size, cf.size*2);
        ctx.restore();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      diag.frames++;
      } catch (err) {
        // 新增：单帧报错不再让整条 rAF 链断裂（原来一帧抛错 = 全屏永久空白）
        errCount++;
        diag.errors = errCount;
        diag.lastError = String((err && err.message) || err);
        if (errCount <= 2) console.warn('[烟花] 渲染帧异常，已跳过该帧:', err);
        if (errCount === 3) revealAll('render-error');
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      // 新增：清理看门狗 / 转屏 / 可见性监听与诊断对象
      clearInterval(watchdog);
      window.removeEventListener('orientationchange', onOrient);
      document.removeEventListener('visibilitychange', onVis);
      if (revealedRef.current) rootRef.current && rootRef.current.removeAttribute('data-reveal');
      try { delete window.__nyDiag; } catch (e) {}
      window.removeEventListener('pointerdown', onDown);
      S.current.ready = false;
      S.current.spawnText = null;
      S.current.spawnCount = null;
      S.current.spawnMidnight = null;
      S.current.triggerEntry = null;
    };
  }, []);

  const latest = apps[0];
  const pad = n => String(n).padStart(2,'0');

  return (
    <>
      <style>{`
        .ny-root{position:relative;min-height:100vh;min-height:100dvh;overflow-x:hidden;background:radial-gradient(circle at 20% 10%,rgba(55,95,220,.38),transparent 45%),radial-gradient(circle at 80% 20%,rgba(170,80,255,.32),transparent 45%),linear-gradient(180deg,#050716 0%,#0a1030 45%,#150b2e 100%);touch-action:pan-y;color:#fff}
        .ny-root .glass{background:linear-gradient(135deg, rgba(255,255,255,.08), rgba(255,255,255,.02)) !important;backdrop-filter:blur(8px) saturate(150%) !important;-webkit-backdrop-filter:blur(8px) saturate(150%) !important;border:1px solid rgba(255,255,255,.16) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16), 0 4px 16px rgba(0,0,0,.12) !important}
        .ny-canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}
        .ny-stars{position:fixed;inset:0;z-index:1;pointer-events:none;background-image:radial-gradient(1.5px 1.5px at 12% 18%,rgba(255,255,255,.85) 50%,transparent 51%),radial-gradient(1.2px 1.2px at 28% 42%,rgba(255,240,200,.75) 50%,transparent 51%),radial-gradient(1.6px 1.6px at 46% 14%,rgba(190,220,255,.8) 50%,transparent 51%),radial-gradient(1.2px 1.2px at 64% 32%,rgba(255,255,255,.7) 50%,transparent 51%),radial-gradient(1.4px 1.4px at 78% 20%,rgba(255,215,150,.75) 50%,transparent 51%);opacity:.8}
        .ny-aurora{position:fixed;border-radius:50%;filter:blur(95px);opacity:.42;pointer-events:none;z-index:0;animation:nyA 16s ease-in-out infinite alternate}
        .ny-aurora-1{width:46vw;height:46vw;left:-12vw;top:-10vw;background:radial-gradient(circle,rgba(90,130,255,.75),rgba(150,100,255,.18) 55%,transparent 72%)}
        .ny-aurora-2{width:42vw;height:42vw;right:-10vw;top:14vh;background:radial-gradient(circle,rgba(255,90,140,.55),rgba(124,196,255,.16) 55%,transparent 72%);animation-delay:-5s}
        @keyframes nyA{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(4vw,-3vh,0) scale(1.12)}100%{transform:translate3d(-3vw,4vh,0) scale(.96)}}
        .ny-content{position:relative;z-index:5;max-width:1000px;margin:0 auto;padding:26px 20px 90px}
        [data-fw]{opacity:0;pointer-events:none}
        .ny-root[data-reveal="1"] [data-fw]{opacity:1 !important;transform:none !important;pointer-events:auto !important}
        .ny-hint{position:fixed;inset:0;z-index:4;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:14px;pointer-events:none;transition:opacity .5s ease}
        .ny-title{font-size:clamp(2rem,6.4vw,4rem);line-height:1.15;margin-top:18px;background:linear-gradient(100deg,#FFE8A3,#FFB7C5,#7CC4FF,#FFD700);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nyT 6s linear infinite}
        @keyframes nyT{0%{background-position:0% 50%}100%{background-position:300% 50%}}
                .ny-card{position:relative;padding:30px;border-radius:28px;background:linear-gradient(145deg, rgba(255,255,255,.10), rgba(255,255,255,.03));border:1px solid rgba(255,225,150,.28);box-shadow:0 12px 50px rgba(0,0,0,.35), inset 0 1px 1px rgba(255,255,255,.4);overflow:hidden}
        .ny-card::before{content:'';position:absolute;inset:0;border-radius:28px;background:linear-gradient(120deg,transparent 30%,rgba(255,232,163,.08) 50%,transparent 70%);pointer-events:none}
        .ny-section{margin-top:26px}
        .ny-label{font-size:13px;letter-spacing:2px;color:rgba(255,232,163,.85);margin-bottom:10px}
        .ny-countdown{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:16px}
        .ny-cd-box{min-width:74px;padding:14px 10px;border-radius:18px;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.2);text-align:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.18)}
        .ny-cd-num{font-size:clamp(1.6rem,5vw,2.6rem);font-weight:900;font-variant-numeric:tabular-nums;background:linear-gradient(180deg,#FFF,#FFD700);-webkit-background-clip:text;background-clip:text;color:transparent}
        .ny-cd-unit{font-size:11px;letter-spacing:3px;color:rgba(255,255,255,.55);margin-top:2px}
        .ny-banner{position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:20;padding:12px 26px;border-radius:999px;background:linear-gradient(120deg,rgba(255,215,0,.22),rgba(255,123,184,.18));border:1px solid rgba(255,232,163,.5);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-size:15px;letter-spacing:1px;box-shadow:0 8px 32px rgba(255,180,60,.25);animation:nyB 0.6s cubic-bezier(0.22,1,0.36,1)}
        @keyframes nyB{0%{transform:translateX(-50%) translateY(-30px);opacity:0}100%{transform:translateX(-50%) translateY(0);opacity:1}}
        .ny-apps{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
        .ny-app{display:flex;align-items:center;gap:10px;padding:12px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);text-decoration:none;color:#fff;transition:transform .18s ease,background .18s ease,border-color .18s ease}
        .ny-app:hover{transform:translateY(-3px);background:rgba(255,255,255,.12);border-color:rgba(255,232,163,.5)}
        .ny-app-icon{width:38px;height:38px;border-radius:10px;flex:none;display:flex;align-items:center;justify-content:center;font-size:20px;background:linear-gradient(145deg,rgba(255,255,255,.18),rgba(255,255,255,.04))}
        .ny-app-name{font-size:14px;font-weight:600}
        .ny-app-desc{font-size:11px;color:rgba(255,255,255,.5);margin-top:2px;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
        .ny-empty{padding:26px;text-align:center;color:rgba(255,255,255,.45);font-size:14px;border-radius:16px;border:1px dashed rgba(255,255,255,.2)}
        .ny-actions{display:flex;gap:10px;margin-top:20px;flex-wrap:wrap}
        .ny-btn{padding:11px 22px;border-radius:14px;font-size:14px;font-weight:600;letter-spacing:1px;cursor:pointer;border:1px solid rgba(255,232,163,.4);background:linear-gradient(120deg,rgba(255,215,0,.18),rgba(255,123,184,.12));color:#FFE8A3;transition:transform .15s ease,box-shadow .15s ease}
        .ny-btn:hover{transform:translateY(-2px);box-shadow:0 6px 20px rgba(255,180,60,.3)}
        .ny-btn-ghost{background:rgba(255,255,255,.06);color:rgba(255,255,255,.75);border-color:rgba(255,255,255,.2)}
        .ny-sound{position:fixed;top:16px;right:16px;z-index:30;width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);backdrop-filter:blur(8px);cursor:pointer;font-size:18px;display:flex;align-items:center;justify-content:center;transition:transform .15s ease}
        .ny-sound:hover{transform:scale(1.1)}
        .ny-foot{margin-top:40px;text-align:center;font-size:12px;color:rgba(255,255,255,.4);letter-spacing:1px}
        .ny-pulse{display:inline-block;animation:nyP 1.4s ease-in-out infinite}
        @keyframes nyP{0%,100%{opacity:.55}50%{opacity:1}}
        @media (max-width:640px){
          .ny-content{padding:20px 14px 70px}
          .ny-card{padding:22px 16px;border-radius:22px}
          .ny-cd-box{min-width:62px;padding:10px 8px}
          .ny-apps{grid-template-columns:repeat(auto-fill,minmax(120px,1fr))}
          .ny-banner{width:calc(100% - 40px);text-align:center;font-size:13px;padding:10px 14px}
        }
      `}</style>

      <div ref={rootRef} className="ny-root" onClick={() => !startedRef.current && startPreview()}>
        <canvas ref={canvasRef} className="ny-canvas" />
        <div className="ny-stars" />
        <div className="ny-aurora ny-aurora-1" />
        <div className="ny-aurora ny-aurora-2" />

        <button
          className="ny-sound"
          onClick={(e) => { e.stopPropagation(); setSoundOn(v => !v); }}
          title={soundOn ? '关闭声音' : '打开声音'}
        >
          {soundOn ? '🔊' : '🔇'}
        </button>

        {banner && <div className="ny-banner">{banner}</div>}

        {!clicked && (
          <div className="ny-hint">
            <div style={{fontSize:'46px'}} className="ny-pulse">🎆</div>
            <div style={{fontSize:'15px',letterSpacing:'3px',color:'rgba(255,232,163,.8)'}}>
              点击任意处，开启新年烟花
            </div>
          </div>
        )}

        <div ref={contentRef} className="ny-content">
          <h1 className="ny-title" data-fw>{newYearNum} 新年快乐</h1>

          <div className="ny-card" data-fw>
            {isJan1 ? (
              <div style={{textAlign:'center',padding:'10px 0'}}>
                <div style={{fontSize:'clamp(1.4rem,4.5vw,2.2rem)',fontWeight:900,background:'linear-gradient(100deg,#FFE8A3,#FF7AB8,#7CC4FF)',WebkitBackgroundClip:'text',backgroundClip:'text',color:'transparent'}}>
                  🎊 今天是 {newYearNum} 年 1 月 1 日 🎊
                </div>
                <div style={{marginTop:8,color:'rgba(255,255,255,.6)',fontSize:14}}>
                  烟花已为你点亮 · 距离 {newYearNum + 1} 年还有 {cd.d} 天
                </div>
              </div>
            ) : (
              <>
                <div className="ny-label" style={{textAlign:'center'}}>距离 {newYearNum} 年还有</div>
                <div className="ny-countdown" data-fw>
                  <div className="ny-cd-box"><div className="ny-cd-num">{pad(cd.d)}</div><div className="ny-cd-unit">天</div></div>
                  <div className="ny-cd-box"><div className="ny-cd-num">{pad(cd.h)}</div><div className="ny-cd-unit">时</div></div>
                  <div className="ny-cd-box"><div className="ny-cd-num">{pad(cd.m)}</div><div className="ny-cd-unit">分</div></div>
                  <div className="ny-cd-box"><div className="ny-cd-num">{pad(cd.s)}</div><div className="ny-cd-unit">秒</div></div>
                </div>
                {previewNum !== null && (
                  <div style={{textAlign:'center',marginTop:10,color:'rgba(255,232,163,.8)',fontSize:13,letterSpacing:2}}>
                    ✨ 正在预览跨年倒计时 · {previewNum} ✨
                  </div>
                )}
              </>
            )}

            <div className="ny-actions" style={{justifyContent:'center'}}>
              <button className="ny-btn" onClick={(e) => { e.stopPropagation(); startPreview(); }}>
                🎇 预览跨年时刻
              </button>
              {!celebrating && (
                <button className="ny-btn ny-btn-ghost" onClick={(e) => { e.stopPropagation(); if (!S.current.spawnText) { console.warn('[祝福] spawnText 未就绪：Canvas useEffect 初始化失败或被中断'); return; } const w = BLESS[Math.floor(Math.random()*BLESS.length)]; console.log('[祝福] 触发:', w, 'fontsReady:', fontsReady); S.current.spawnText(w); }}>
                  💫 放一句祝福
                </button>
              )}
            </div>
          </div>

          <div className="ny-section" data-fw>
            <div className="ny-label">🧨 新年资源</div>
            {apps.length ? (
              <div className="ny-apps">
                {apps.map(a => (
                  <Link key={a.id} href={`/download/${a.id}`} className="ny-app">
                    <div className="ny-app-icon">{a.icon || '🎁'}</div>
                    <div style={{minWidth:0}}>
                      <div className="ny-app-name">{a.name}</div>
                      {a.desc && <div className="ny-app-desc">{a.desc}</div>}
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="ny-empty">资源筹备中，敬请期待…</div>
            )}
          </div>

          {latest && (
            <div className="ny-section" data-fw>
              <div className="ny-label">🌟 最新上架</div>
              <Link href={`/download/${latest.id}`} className="ny-app" style={{padding:16}}>
                <div className="ny-app-icon" style={{width:46,height:46,fontSize:24}}>{latest.icon || '🎁'}</div>
                <div style={{minWidth:0}}>
                  <div className="ny-app-name" style={{fontSize:16}}>{latest.name}</div>
                  {latest.desc && <div className="ny-app-desc" style={{WebkitLineClamp:2,marginTop:4}}>{latest.desc}</div>}
                </div>
              </Link>
            </div>
          )}

          <div className="ny-foot" data-fw>
            {newYearNum} · 愿新年，胜旧年 <span className="ny-pulse">🎆</span>
          </div>
        </div>
      </div>
    </>
  );
}
