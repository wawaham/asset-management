import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { EditorContent, useEditor } from '@tiptap/react';
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import * as Select from '@radix-ui/react-select';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Calculator,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CircleDollarSign,
  ClipboardCheck,
  ClipboardList,
  Database,
  Edit3,
  Eye,
  FileText,
  Heart,
  History,
  Home,
  House,
  ImagePlus,
  Landmark,
  LineChart,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Maximize2,
  Percent,
  Plus,
  ReceiptText,
  FolderOpen,
  Save,
  Sparkles,
  Trash2,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import { supabase, isSupabaseReady } from './supabase';
import { getAssetMonthContext } from './asset-months';
import { assetPurposeSpending } from './asset-purpose-spending';
import { WeddingGuestsPage } from './planning-pages';
import { usePlanningDocument } from './use-planning-document';
import { HomePlanningPages } from './wedding-ledger';
import './styles.css';

const partners = ['인웅', '운정'];
const ownerAliases = {
  나: '인웅',
  여자친구: '운정',
};

const defaultCategories = [
  '청년도약계좌',
  '주택청약',
  'ISA',
  'NH CMA',
  '미래에셋 CMA',
  '전세보증금',
  '코인',
  '연금저축펀드',
  '현금자산',
];

const storageKey = 'couple-asset-snapshots';
const deletedMonthsKey = 'couple-asset-deleted-months';
const assetDraftsKey = 'couple-asset-drafts';
const hundredMillion = 100000000;
const tenThousand = 10000;
const ltvRatio = 0.7;
const ltvMaxLoan = 600000000;
const dsrRatio = 0.4;
const stressRateAdd = 1.5;
const emptyTipContent = '<p></p>';
const tipImageBucket = 'tip-images';
const visitImageBucket = 'visit-images';
const savedEmailKey = 'asset-wallet-saved-email';
const emptyAssetPlan = {};
const defaultVisitQuestions = [
  '주차 체감:',
  '관리비 / 장기수선충당금 확인 경로:',
  '로얄동 / 로얄층 / 비선호 라인:',
  '동별 분위기 차이:',
  '주변 단지와 비교할 점:',
].join('\n');

const emptyVisitSections = {
  before: {
    region: '',
    complex: '',
    price: '',
    questions: defaultVisitQuestions,
  },
  field: {
    station: '',
    atmosphere: '',
    amenities: '',
    slope: '',
    food: '',
    age: '',
    parking: '',
    elevator: '',
    landscaping: '',
    view: '',
    noise: '',
  },
  after: {
    pros: '',
    cons: '',
    risk: '',
    nextAction: '',
  },
  realtor: {
    purpose: '',
    budget: '',
    alternatives: '',
    royal: '',
    redevelopment: '',
    localMood: '',
  },
};

const visitPurposeOptions = ['실거주', '투자', '실거주+투자', '비교 조사'];

const visitSectionGroups = [
  {
    key: 'before',
    title: '1. 임장 전',
    description: '지역, 단지, 가격 흐름을 먼저 잡아두는 구간',
    fields: [
      ['region', '지역 선택 / 생활권', '예: 마포구 아현 생활권, 공덕역-애오개역 사이. 출퇴근 동선과 학교 배정까지 같이 보기'],
      ['complex', '단지 후보 / 주변 아파트', '예: A단지 중심으로 B, C단지도 함께 비교. 한 단지만 보지 않기'],
      ['price', '실거래 · 호가 · 전세가', '예: 최근 3개월 실거래, 현재 최저 호가, 전세가율, 갭 차이'],
      ['questions', '기본 확인 항목', '임장 전에 물어볼 질문을 줄 단위로 정리해두세요.'],
    ],
  },
  {
    key: 'field',
    title: '2. 현장 확인',
    description: '단지 안팎에서 직접 걸어봐야 알 수 있는 조건',
    fields: [
      ['station', '역-정문 거리 / 체감 시간', '예: 역 3번 출구에서 정문까지 도보 9분. 신호 2번, 밤길은 밝은 편'],
      ['atmosphere', '거리 분위기 / 보행감', '예: 평일 저녁 유동인구, 골목 폭, 아이 데리고 걷기 편한지'],
      ['amenities', '상권 · 학원가 · 마트 · 병원', '예: 대형마트 10분, 편의점 2곳, 초등 학원가는 역 반대편'],
      ['slope', '언덕 / 경사 / 야간 이동', '예: 단지 후문 쪽 경사 있음. 유모차/비 오는 날 체감 체크 필요'],
      ['food', '근처 맛집 / 쉬어갈 곳', '예: 다시 임장 갈 때 들를 식당, 카페, 쉬기 좋은 동선'],
      ['age', '연식 / 관리상태', '예: 2008년식이지만 외벽과 공용부 관리 양호. 복도 냄새 없음'],
      ['parking', '주차장 / 이중주차 / 동선', '예: 지하주차장 연결동, 저녁 8시 기준 여유/부족, 이중주차 여부'],
      ['elevator', '엘리베이터 / 필로티', '예: 동별 엘베 2대, 출근 시간 대기감, 필로티 바람/소음'],
      ['landscaping', '조경 / 커뮤니티 / 동간거리', '예: 산책로 좋음, 놀이터 상태, 커뮤니티 실제 이용감'],
      ['view', '조망 / 향 / 층별 차이', '예: 남동향 12층부터 트임. 저층은 앞동 간섭 있음'],
      ['noise', '소음 / 냄새 / 주변 위험요소', '예: 대로변 차 소리, 음식점 냄새, 학교/상가 소음'],
    ],
  },
  {
    key: 'after',
    title: '3. 다녀와서',
    description: '좋았던 점, 아쉬운 점, 다음 액션을 바로 남기기',
    fields: [
      ['pros', '좋았던 점', '예: 역세권 체감, 단지 조용함, 상권 접근성, 생각보다 좋은 포인트'],
      ['cons', '아쉬운 점', '예: 주차, 언덕, 소음, 관리상태, 가격 대비 애매했던 점'],
      ['risk', '금지사항 / 리스크', '예: 돈 내고 임장크루 금지, 매수 전 반드시 재확인할 리스크'],
      ['nextAction', '다음에 확인할 것', '예: 낮/밤 재방문, 다른 타입 보기, 관리비 확인, 실거래 추적'],
    ],
  },
  {
    key: 'realtor',
    title: '4. 부동산 방문',
    description: '중개사에게 들은 정보와 시장 분위기',
    fields: [
      ['purpose', '실거주인지 투자용인지', '예: 우리는 실거주 중심이라고 말했을 때 추천 매물이 어떻게 바뀌었는지'],
      ['budget', '예산 공개 여부 / 상담 포인트', '예: 예산을 어디까지 말했는지, 추천 매물이 어떻게 달라졌는지, 잔금 일정'],
      ['alternatives', '같이 보는 단지', '예: 같은 가격대에서 비교 추천받은 단지와 이유'],
      ['royal', '로얄동 · 로얄층', '예: 선호 동/층, 비선호 라인, 가격 차이가 나는 이유'],
      ['redevelopment', '재건축 · 재개발 진행상황', '예: 추진위/조합 단계, 안전진단, 주변 개발 호재의 실제 온도'],
      ['localMood', '요즘 거래 분위기', '예: 최근 문의량, 매수자/매도자 분위기, 거래가 잘 되는 타입'],
    ],
  },
];
const aprilRows = [
  { owner: '인웅', category: '청년도약계좌', amount: 0.077 * hundredMillion },
  { owner: '인웅', category: '주택청약', amount: 0.175 * hundredMillion },
  { owner: '인웅', category: 'ISA', amount: 0.894 * hundredMillion },
  { owner: '인웅', category: 'NH CMA', amount: 0.405 * hundredMillion },
  { owner: '인웅', category: '미래에셋 CMA', amount: 0.1 * hundredMillion },
  { owner: '인웅', category: '전세보증금', amount: 0.98 * hundredMillion },
  { owner: '인웅', category: '코인(이더리움)', amount: 0.123 * hundredMillion },
  { owner: '인웅', category: '연금저축펀드', amount: 0.055 * hundredMillion },
  { owner: '인웅', category: '아빠 증여', amount: 0.5 * hundredMillion },
  { owner: '운정', category: '주택청약', amount: 1080 * tenThousand },
  { owner: '운정', category: '청년도약계좌', amount: 880 * tenThousand },
  { owner: '운정', category: '국장 CMA', amount: 400 * tenThousand },
  { owner: '운정', category: 'ISA', amount: 200 * tenThousand },
];

const mayRows = [
  { owner: '인웅', category: '청년도약계좌', amount: 0.084 * hundredMillion },
  { owner: '인웅', category: '주택청약', amount: 0.178 * hundredMillion },
  { owner: '인웅', category: 'ISA', amount: 1.13 * hundredMillion },
  { owner: '인웅', category: 'NH CMA', amount: 0.469 * hundredMillion },
  { owner: '인웅', category: '미래에셋 CMA', amount: 0.1 * hundredMillion },
  { owner: '인웅', category: '전세보증금', amount: 0.98 * hundredMillion },
  { owner: '인웅', category: '코인(이더리움)', amount: 0.127 * hundredMillion },
  { owner: '인웅', category: '연금저축펀드', amount: 0.059 * hundredMillion },
  { owner: '인웅', category: '아빠 증여', amount: 0.5 * hundredMillion },
  { owner: '운정', category: '주택청약', amount: 1080 * tenThousand },
  { owner: '운정', category: '청년도약계좌', amount: 950 * tenThousand },
  { owner: '운정', category: '국장 CMA', amount: 513 * tenThousand },
  { owner: '운정', category: 'ISA', amount: 218 * tenThousand },
];

function createBlankRows() {
  return partners.flatMap((owner) => defaultCategories.map((category) => ({
    id: crypto.randomUUID(),
    owner,
    category,
    amount: '',
    memo: '',
  })));
}

const initialRows = createBlankRows();

const sampleSnapshots = [
  {
    month: '2026-03',
    rows: [
      { owner: '인웅', category: '청년도약계좌', amount: 7000000 },
      { owner: '인웅', category: '주택청약', amount: 17000000 },
      { owner: '인웅', category: 'ISA', amount: 85000000 },
      { owner: '인웅', category: 'NH CMA', amount: 33000000 },
      { owner: '인웅', category: '미래에셋 CMA', amount: 8000000 },
      { owner: '인웅', category: '전세보증금', amount: 98000000 },
      { owner: '인웅', category: '코인(이더리움)', amount: 10000000 },
      { owner: '인웅', category: '연금저축펀드', amount: 5000000 },
      { owner: '운정', category: '주택청약', amount: 10600000 },
      { owner: '운정', category: '청년도약계좌', amount: 8300000 },
      { owner: '운정', category: '국장 CMA', amount: 3600000 },
      { owner: '운정', category: 'ISA', amount: 1800000 },
    ],
  },
  { month: '2026-04', rows: aprilRows },
  { month: '2026-05', rows: mayRows },
];

function formatWon(value) {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(Math.round(value || 0));
}

function formatCompactWon(value) {
  const amount = Math.round(value || 0);
  if (amount >= hundredMillion) {
    const eok = amount / hundredMillion;
    return `${Number.isInteger(eok) ? eok : eok.toFixed(2)}억`;
  }
  if (amount >= tenThousand) {
    return `${Math.round(amount / tenThousand).toLocaleString('ko-KR')}만`;
  }
  return amount.toLocaleString('ko-KR');
}

function formatSignedWon(value) {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${formatWon(Math.abs(value))}`;
}

function formatPercent(value) {
  if (value === null) return '-';
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${Math.abs(value).toFixed(1)}%`;
}

function getDelta(current, previous) {
  const amount = current - previous;
  return {
    amount,
    percent: previous ? (amount / previous) * 100 : null,
    tone: amount > 0 ? 'up' : amount < 0 ? 'down' : 'flat',
  };
}

function findPreviousAssetAmount(row, previousRows) {
  const category = String(row.category || '').trim().toLocaleLowerCase('ko-KR');
  const previousRow = previousRows.find((candidate) => (
    normalizeOwner(candidate.owner) === normalizeOwner(row.owner)
    && String(candidate.category || '').trim().toLocaleLowerCase('ko-KR') === category
  ));

  return previousRow ? normalizeAmount(previousRow.amount) : null;
}

function parseWonInput(value) {
  return normalizeAmount(value);
}

function monthlyEqualPayment(principal, annualRate, years) {
  const months = years * 12;
  const monthlyRate = annualRate / 100 / 12;
  if (!monthlyRate) return principal / months;
  return principal * monthlyRate * ((1 + monthlyRate) ** months) / (((1 + monthlyRate) ** months) - 1);
}

function annualPaymentFactor(method, annualRate, years) {
  const months = years * 12;
  const monthlyRate = annualRate / 100 / 12;

  if (method === 'equal-principal') {
    const principalFactor = 12 / months;
    const interestFactor = Array.from({ length: 12 }, (_, index) => (1 - index / months) * monthlyRate)
      .reduce((sum, value) => sum + value, 0);
    return principalFactor + interestFactor;
  }

  if (method === 'graduated') {
    return (monthlyEqualPayment(1, annualRate, years) * 12) * 0.78;
  }

  return monthlyEqualPayment(1, annualRate, years) * 12;
}

function calculateLoanLimit({ homePrice, annualIncome, annualRate, years, method, stressApplied }) {
  const ltvLimit = Math.min(homePrice * ltvRatio, ltvMaxLoan);
  const dsrAnnualLimit = annualIncome * dsrRatio;
  const dsrRate = annualRate + (stressApplied ? stressRateAdd : 0);
  const factor = annualPaymentFactor(method, dsrRate, years);
  const realFactor = annualPaymentFactor(method, annualRate, years);
  const dsrLimit = factor ? dsrAnnualLimit / factor : ltvLimit;
  const finalLimit = Math.max(0, Math.min(ltvLimit, dsrLimit));
  const realAnnualPayment = finalLimit * realFactor;
  const reviewAnnualPayment = finalLimit * factor;
  const realMonthlyPayment = realAnnualPayment / 12;
  const dsrMonthlyPayment = reviewAnnualPayment / 12;
  const realDsr = annualIncome ? (realAnnualPayment / annualIncome) * 100 : 0;
  const stressDsr = annualIncome ? (reviewAnnualPayment / annualIncome) * 100 : 0;

  return {
    ltvLimit,
    dsrLimit,
    finalLimit,
    neededCash: Math.max(0, homePrice - finalLimit),
    realMonthlyPayment,
    dsrMonthlyPayment,
    realDsr,
    stressDsr,
    bottleneck: ltvLimit <= dsrLimit ? 'LTV' : 'DSR',
    dsrRate,
  };
}

function stripHtml(html) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  return doc.body.textContent?.replace(/\s+/g, ' ').trim() || '';
}

function sanitizeEditorHtml(html) {
  const doc = new DOMParser().parseFromString(html || emptyTipContent, 'text/html');
  doc.querySelectorAll('script, iframe, object, embed, link, style').forEach((node) => node.remove());
  doc.body.querySelectorAll('*').forEach((node) => {
    [...node.attributes].forEach((attribute) => {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.toLowerCase();
      if (name.startsWith('on') || value.includes('javascript:')) {
        node.removeAttribute(attribute.name);
      }
    });
  });
  return doc.body.innerHTML || emptyTipContent;
}

function formatDateTime(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function safeFileName(name) {
  return String(name || 'image')
    .normalize('NFKD')
    .replace(/[^\w.-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

function parseMapCoordinates(rawUrl) {
  const source = String(rawUrl || '').trim();
  if (!source) return null;

  const decoded = decodeURIComponent(source);
  const patterns = [
    /[?&#](?:lat|latitude)=([0-9.]+).*?[?&#](?:lng|lon|longitude)=([0-9.]+)/i,
    /[?&#](?:lng|lon|longitude)=([0-9.]+).*?[?&#](?:lat|latitude)=([0-9.]+)/i,
    /[?&#]c=([0-9.]+),([0-9.]+)/i,
    /!3d([0-9.]+)!4d([0-9.]+)/i,
    /@([0-9.]+),([0-9.]+)/i,
  ];

  for (const pattern of patterns) {
    const match = decoded.match(pattern);
    if (!match) continue;
    const first = Number(match[1]);
    const second = Number(match[2]);
    if (!Number.isFinite(first) || !Number.isFinite(second)) continue;

    if (first > 1000000 && second > 1000000) {
      const earthRadius = 6378137;
      const lng = (first / earthRadius) * (180 / Math.PI);
      const lat = (2 * Math.atan(Math.exp(second / earthRadius)) - Math.PI / 2) * (180 / Math.PI);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    }

    if (first > 120 && second < 45) return { lng: first, lat: second };
    if (second > 120 && first < 45) return { lat: first, lng: second };
  }

  return null;
}

async function geocodeVisitAddress(address) {
  const query = String(address || '').trim();
  if (!query) return null;

  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', '1');
    url.searchParams.set('accept-language', 'ko');
    url.searchParams.set('q', query);
    const response = await fetch(url.toString());
    if (!response.ok) return null;
    const [result] = await response.json();
    const lat = Number(result?.lat);
    const lng = Number(result?.lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  } catch {
    return null;
  }

  return null;
}

async function resolveVisitCoordinates(record) {
  const normalized = normalizeVisitRecord(record);
  const lat = Number(normalized.lat);
  const lng = Number(normalized.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };

  const urlCoordinates = parseMapCoordinates(normalized.map_url);
  if (urlCoordinates) return urlCoordinates;

  return geocodeVisitAddress(normalized.address || normalized.apartment_name);
}

function formatAxisAmount(value) {
  if (value >= 100000000) {
    const amount = value / 100000000;
    return `${Number.isInteger(amount) ? amount : amount.toFixed(1)}억`;
  }
  if (value >= 10000) {
    return `${Math.round(value / 10000).toLocaleString('ko-KR')}만`;
  }
  return Math.round(value).toLocaleString('ko-KR');
}

function normalizeAmount(value) {
  const numeric = Number(String(value).replaceAll(',', ''));
  return Number.isFinite(numeric) ? numeric : 0;
}

function formatAmountInput(value) {
  const rawValue = String(value ?? '').replaceAll(',', '').trim();
  if (!rawValue) return '';
  const numeric = Number(rawValue);
  if (!Number.isFinite(numeric)) return String(value ?? '');
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 }).format(numeric);
}

function parseUserAgent(userAgent) {
  const ua = userAgent || '';
  const browser = [
    [/Edg\/([\d.]+)/, 'Edge'],
    [/Chrome\/([\d.]+)/, 'Chrome'],
    [/Firefox\/([\d.]+)/, 'Firefox'],
    [/Version\/([\d.]+).*Safari/, 'Safari'],
  ].find(([pattern]) => pattern.test(ua));
  const os = [
    [/Windows NT/, 'Windows'],
    [/Mac OS X/, 'macOS'],
    [/Android/, 'Android'],
    [/(iPhone|iPad|iPod)/, 'iOS'],
    [/Linux/, 'Linux'],
  ].find(([pattern]) => pattern.test(ua));
  const device = /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : /iPad|Tablet/i.test(ua) ? 'tablet' : 'desktop';

  return {
    browser: browser ? browser[1] : 'Unknown',
    os: os ? os[1] : 'Unknown',
    device,
  };
}

function getGeoPosition() {
  if (!navigator.geolocation) {
    return Promise.resolve({ status: 'unsupported' });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        status: 'granted',
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      }),
      (error) => resolve({ status: error.code === 1 ? 'denied' : 'unavailable', message: error.message }),
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 1200 },
    );
  });
}

async function getLocationSnapshot() {
  if (!navigator.permissions?.query) return getGeoPosition();

  try {
    const permission = await navigator.permissions.query({ name: 'geolocation' });
    if (permission.state !== 'granted') return { status: permission.state };
    return getGeoPosition();
  } catch {
    return { status: 'unknown' };
  }
}

async function captureClientContext() {
  const parsed = parseUserAgent(navigator.userAgent);
  const location = await getLocationSnapshot();

  return {
    location,
    client: {
      ...parsed,
      userAgent: navigator.userAgent,
      language: navigator.language,
      languages: Array.from(navigator.languages || []),
      platform: navigator.platform,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      screen: {
        width: window.screen?.width,
        height: window.screen?.height,
        pixelRatio: window.devicePixelRatio,
      },
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
      },
      url: window.location.href,
      referrer: document.referrer || null,
      recordedAt: new Date().toISOString(),
    },
  };
}

async function writeActivityLogEntry({ session, action, month = null, total = 0 }) {
  if (!isSupabaseReady || !session) return;

  try {
    const context = await captureClientContext();
    const { error } = await supabase.from('asset_activity_logs').insert({
      action,
      month,
      total,
      user_id: session.user.id,
      user_email: session.user.email,
      client_context: context.client,
      location: context.location,
    });

    if (error) {
      console.warn('Activity log failed:', error.message);
    }
  } catch (error) {
    console.warn('Activity log failed:', error);
  }
}

function normalizeOwner(owner) {
  return ownerAliases[owner] || owner;
}

function normalizeRows(rows) {
  return rows.map((row) => ({ ...row, owner: normalizeOwner(row.owner) }));
}

function rowsWithIds(rows) {
  return normalizeRows(rows).map((row) => ({
    id: crypto.randomUUID(),
    owner: row.owner,
    category: row.category,
    amount: row.amount,
    memo: row.memo || '',
  }));
}

function comparableRows(rows) {
  return normalizeRows(rows || []).map((row) => ({
    owner: normalizeOwner(row.owner),
    category: String(row.category || '').trim(),
    amount: normalizeAmount(row.amount),
    memo: String(row.memo || '').trim(),
  }));
}

function rowsAreEqual(left, right) {
  return JSON.stringify(comparableRows(left)) === JSON.stringify(comparableRows(right));
}

function getAssetDrafts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(assetDraftsKey) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function getAssetDraft(month) {
  return getAssetDrafts()[month] || null;
}

function storeAssetDraft(month, rows) {
  const drafts = getAssetDrafts();
  drafts[month] = { rows: comparableRows(rows), savedAt: new Date().toISOString() };
  localStorage.setItem(assetDraftsKey, JSON.stringify(drafts));
}

function removeAssetDraft(month) {
  const drafts = getAssetDrafts();
  delete drafts[month];
  localStorage.setItem(assetDraftsKey, JSON.stringify(drafts));
}

function snapshotTotal(snapshot, owner) {
  return normalizeRows(snapshot.rows || []).reduce((sum, row) => {
    if (owner && normalizeOwner(row.owner) !== owner) return sum;
    return sum + normalizeAmount(row.amount);
  }, 0);
}

function getDeletedSnapshotMonths() {
  try {
    const parsed = JSON.parse(localStorage.getItem(deletedMonthsKey) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setDeletedSnapshotMonths(months) {
  localStorage.setItem(deletedMonthsKey, JSON.stringify([...new Set(months)]));
}

function mergeSeedSnapshots(snapshots) {
  const deletedMonths = new Set(getDeletedSnapshotMonths());
  const normalized = snapshots.map((snapshot) => ({
    ...snapshot,
    rows: normalizeRows(snapshot.rows || []),
  }));
  const seedMonths = new Set(['2026-04', '2026-05']);
  const withoutSeedMonths = normalized.filter((snapshot) => !seedMonths.has(snapshot.month));
  const seedSnapshots = sampleSnapshots.filter((snapshot) => seedMonths.has(snapshot.month) && !deletedMonths.has(snapshot.month));
  return [...withoutSeedMonths, ...seedSnapshots].sort((a, b) => a.month.localeCompare(b.month));
}

function getCurrentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function getPreferredAssetMonth(snapshots, currentMonth = getCurrentMonthKey()) {
  const recordedMonths = snapshots
    .map((snapshot) => snapshot.month)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  if (recordedMonths.includes(currentMonth)) return currentMonth;

  const latestPreviousMonth = recordedMonths
    .filter((recordedMonth) => recordedMonth < currentMonth)
    .at(-1);

  return latestPreviousMonth || currentMonth;
}

function clearStoredSupabaseSession() {
  Object.keys(localStorage)
    .filter((key) => key.startsWith('sb-') && key.includes('-auth-token'))
    .forEach((key) => localStorage.removeItem(key));
}

function App() {
  const [page, setPage] = useState('assets');
  const [documentLinkId, setDocumentLinkId] = useState('');
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(!isSupabaseReady);
  const [month, setMonth] = useState(() => getPreferredAssetMonth(sampleSnapshots));
  const [rows, setRows] = useState(() => {
    const preferredMonth = getPreferredAssetMonth(sampleSnapshots);
    const preferredSnapshot = sampleSnapshots.find((snapshot) => snapshot.month === preferredMonth);
    return rowsWithIds(preferredSnapshot?.rows || createBlankRows());
  });
  const [snapshots, setSnapshots] = useState(sampleSnapshots);
  const [assetSourceReady, setAssetSourceReady] = useState(!isSupabaseReady);
  const [newCategory, setNewCategory] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [trendModalOpen, setTrendModalOpen] = useState(false);
  const [celebration, setCelebration] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState(null);

  useEffect(() => {
    if (!isSupabaseReady) {
      loadLocalSnapshots();
      return;
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        clearStoredSupabaseSession();
        setSession(null);
        setAuthReady(true);
        return;
      }
      setSession(data.session);
      setAuthReady(true);
    }).catch(() => {
      clearStoredSupabaseSession();
      setSession(null);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        loadSnapshots();
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const { selectedSnapshot, previousSnapshot } = useMemo(
    () => getAssetMonthContext(snapshots, month),
    [month, snapshots]
  );
  const initialMonthRows = useMemo(
    () => selectedSnapshot?.rows || previousSnapshot?.rows || createBlankRows(),
    [selectedSnapshot, previousSnapshot]
  );
  const hasUnsavedChanges = useMemo(
    () => !rowsAreEqual(rows, initialMonthRows),
    [rows, initialMonthRows]
  );

  useEffect(() => {
    const savedRows = initialMonthRows;
    const draft = getAssetDraft(month);
    const snapshotUpdatedAt = selectedSnapshot?.updated_at ? Date.parse(selectedSnapshot.updated_at) : 0;
    const draftUpdatedAt = draft?.savedAt ? Date.parse(draft.savedAt) : 0;
    const canRestoreDraft = draft?.rows
      && draftUpdatedAt >= snapshotUpdatedAt
      && !rowsAreEqual(draft.rows, savedRows);

    setRows(rowsWithIds(canRestoreDraft ? draft.rows : savedRows));
    setDraftRestored(Boolean(canRestoreDraft));
    if (draft && !canRestoreDraft) removeAssetDraft(month);
  }, [month, selectedSnapshot, initialMonthRows]);

  useEffect(() => {
    if (!hasUnsavedChanges) {
      const cleanupTimer = window.setTimeout(() => {
        removeAssetDraft(month);
        setDraftRestored(false);
      }, 100);
      return () => window.clearTimeout(cleanupTimer);
    }

    const timer = window.setTimeout(() => storeAssetDraft(month, rows), 450);
    return () => window.clearTimeout(timer);
  }, [hasUnsavedChanges, month, rows]);

  useEffect(() => {
    function warnBeforeUnload(event) {
      if (!hasUnsavedChanges) return;
      storeAssetDraft(month, rows);
      event.preventDefault();
      event.returnValue = '';
    }

    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [hasUnsavedChanges, month, rows]);

  const totals = useMemo(() => {
    const byOwner = partners.reduce((acc, owner) => ({ ...acc, [owner]: 0 }), {});
    const byCategory = {};
    rows.forEach((row) => {
      const owner = normalizeOwner(row.owner);
      const amount = normalizeAmount(row.amount);
      byOwner[owner] = (byOwner[owner] || 0) + amount;
      byCategory[row.category] = (byCategory[row.category] || 0) + amount;
    });
    const combined = Object.values(byOwner).reduce((sum, value) => sum + value, 0);
    return { byOwner, byCategory, combined };
  }, [rows]);

  const previousTotal = useMemo(() => (previousSnapshot ? snapshotTotal(previousSnapshot) : 0), [previousSnapshot]);
  const monthlyGrowth = totals.combined - previousTotal;
  const summaryDeltas = useMemo(() => ({
    combined: getDelta(totals.combined, previousTotal),
    inwoong: getDelta(totals.byOwner['인웅'], previousSnapshot ? snapshotTotal(previousSnapshot, '인웅') : 0),
    woonjung: getDelta(totals.byOwner['운정'], previousSnapshot ? snapshotTotal(previousSnapshot, '운정') : 0),
  }), [previousSnapshot, previousTotal, totals]);
  const categoryEntries = Object.entries(totals.byCategory)
    .sort(([, a], [, b]) => b - a)
    .filter(([, amount]) => amount > 0);
  const maxCategory = Math.max(...categoryEntries.map(([, amount]) => amount), 1);
  const budgetSnapshot = assetSourceReady ? snapshots.find((snapshot) => snapshot.month === getPreferredAssetMonth(snapshots)) : null;
  const pageTitles = {
    assets: '월별 자산 현황',
    ltv: 'LTV 계산기',
    visits: '임장 노트',
    'property-checklist': '매수 체크리스트',
    tips: '부동산 꿀팁',
    budget: '내 집 예산',
    ledger: '결혼 가계부',
    'wedding-documents': '결혼 서류',
    'home-documents': '주택 서류',
    guests: '축의 명단',
  };

  function loadLocalSnapshots() {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return;

    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length) {
        const loadedSnapshots = mergeSeedSnapshots(parsed);
        const preferredMonth = getPreferredAssetMonth(loadedSnapshots);
        const preferredSnapshot = loadedSnapshots.find((snapshot) => snapshot.month === preferredMonth);
        setSnapshots(loadedSnapshots);
        setMonth(preferredMonth);
        if (preferredSnapshot) setRows(rowsWithIds(preferredSnapshot.rows));
      }
    } catch {
      localStorage.removeItem(storageKey);
    }
  }

  function updateRow(id, key, value) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, [key]: value } : row)));
  }

  function addCategory() {
    const category = newCategory.trim();
    if (!category) return;
    setRows((current) => [
      ...current,
      ...partners.map((owner) => ({
        id: crypto.randomUUID(),
        owner,
        category,
        amount: '',
        memo: '',
      })),
    ]);
    setNewCategory('');
  }

  function addManualRow(owner) {
    setRows((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        owner,
        category: '새 항목',
        amount: '',
        memo: '',
      },
    ]);
  }

  function removeRow(id) {
    setRows((current) => current.filter((row) => row.id !== id));
  }

  async function loadSnapshots() {
    if (!isSupabaseReady || !supabase.auth) return;

    setLoading(true);
    setStatus('Supabase에서 기록을 불러오는 중입니다.');
    const { data, error } = await supabase
      .from('asset_snapshots')
      .select('*')
      .order('month', { ascending: true });

    if (error) {
      setStatus(`불러오기 실패: ${error.message}`);
      setLoading(false);
      return;
    }

    const loaded = mergeSeedSnapshots(data.map((item) => ({
      month: item.month,
      rows: item.rows || [],
      updated_at: item.updated_at,
    })));
    const nextSnapshots = loaded.length ? loaded : sampleSnapshots;
    const preferredMonth = getPreferredAssetMonth(nextSnapshots);
    const preferredSnapshot = nextSnapshots.find((item) => item.month === preferredMonth);
    setSnapshots(nextSnapshots);
    setAssetSourceReady(true);
    setMonth(preferredMonth);
    if (preferredSnapshot) setRows(rowsWithIds(preferredSnapshot.rows));
    setStatus('Supabase 기록을 불러왔습니다.');
    setLoading(false);
  }

  async function saveSnapshot() {
    const cleanRows = comparableRows(rows);
    const celebrationPayload = {
      month,
      total: totals.combined,
      growth: monthlyGrowth,
      previousMonth: previousSnapshot?.month,
    };

    function commitSnapshotLocally(updatedAt = new Date().toISOString()) {
      setDeletedSnapshotMonths(getDeletedSnapshotMonths().filter((deletedMonth) => deletedMonth !== month));
      setSnapshots((current) => {
        const next = current.filter((snapshot) => snapshot.month !== month);
        const sorted = [...next, { month, rows: cleanRows, updated_at: updatedAt }]
          .sort((a, b) => a.month.localeCompare(b.month));
        localStorage.setItem(storageKey, JSON.stringify(sorted));
        return sorted;
      });
      removeAssetDraft(month);
      setDraftRestored(false);
    }

    if (!isSupabaseReady) {
      commitSnapshotLocally();
      setStatus('Supabase 환경값이 없어서 브라우저에만 임시 저장했습니다.');
      setCelebration(celebrationPayload);
      return;
    }

    if (!session) {
      setStatus('로그인 후 Supabase에 저장할 수 있습니다.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.from('asset_snapshots').upsert({
      month,
      rows: cleanRows,
      total: totals.combined,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      setStatus(`저장 실패: ${error.message}`);
    } else {
      commitSnapshotLocally();
      await writeActivityLog('save', month, totals.combined);
      setStatus(`${month} 자산 기록을 저장했습니다.`);
      setCelebration(celebrationPayload);
    }
    setLoading(false);
  }

  async function deleteSnapshot({ email, password }) {
    if (!isSupabaseReady) {
      setStatus('Supabase 환경값이 없어서 브라우저 기록만 삭제했습니다.');
      removeSnapshotLocally(month);
      setDeleteModalOpen(false);
      return { ok: true };
    }

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError) {
      return { ok: false, message: '이메일 또는 비밀번호가 맞지 않습니다.' };
    }

    const { error } = await supabase.from('asset_snapshots').delete().eq('month', month);
    if (error) {
      return { ok: false, message: `삭제 실패: ${error.message}` };
    }

    await writeActivityLog('delete', month, snapshotTotal({ rows }));
    removeSnapshotLocally(month);
    setStatus(`${month} 자산 기록을 삭제했습니다.`);
    setDeleteModalOpen(false);
    return { ok: true };
  }

  async function writeActivityLog(action, targetMonth, total) {
    await writeActivityLogEntry({ session, action, month: targetMonth, total });
  }

  function removeSnapshotLocally(targetMonth) {
    removeAssetDraft(targetMonth);
    setDeletedSnapshotMonths([...getDeletedSnapshotMonths(), targetMonth]);
    setSnapshots((current) => {
      const next = current.filter((snapshot) => snapshot.month !== targetMonth);
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
    setRows(createBlankRows());
  }

  function applySnapshot(snapshot) {
    requestNavigation(() => setMonth(snapshot.month));
  }

  function openAssetsPage() {
    const preferredMonth = getPreferredAssetMonth(snapshots);
    requestNavigation(() => {
      setMonth(preferredMonth);
      setPage('assets');
    });
  }

  function requestNavigation(action) {
    if (hasUnsavedChanges) {
      storeAssetDraft(month, rows);
      setPendingNavigation({ action });
      return;
    }
    action();
  }

  function navigateToPage(nextPage) {
    requestNavigation(() => setPage(nextPage));
  }

  function openDocuments(destination, linkId = '') {
    requestNavigation(() => {
      setDocumentLinkId(linkId);
      setPage(destination);
    });
  }

  function changeMonth(nextMonth) {
    if (nextMonth === month) return;
    requestNavigation(() => setMonth(nextMonth));
  }

  function discardAndContinue() {
    const action = pendingNavigation?.action;
    removeAssetDraft(month);
    setDraftRestored(false);
    setRows(rowsWithIds(initialMonthRows));
    setPendingNavigation(null);
    action?.();
  }

  function signOut() {
    requestNavigation(async () => {
      await supabase.auth.signOut();
      setAssetSourceReady(false);
      setStatus('로그아웃되었습니다.');
    });
  }

  if (!authReady) {
    return (
      <main className="app-shell auth-layout">
        <div className="auth-card">
          <Loader2 className="spin" size={24} />
          <h1>보안 세션을 확인하는 중입니다.</h1>
        </div>
      </main>
    );
  }

  if (isSupabaseReady && !session) {
    return <AuthScreen />;
  }

  return (
    <main className="app-shell">
      <section className="topbar">
        <div>
          <p className="eyebrow">
            <Sparkles size={15} /> 인웅 · 운정
          </p>
          <h1>{pageTitles[page]}</h1>
        </div>
        <div className="top-actions">
          <nav className="page-tabs" aria-label="페이지 이동">
            <button className={page === 'assets' ? 'active' : ''} aria-current={page === 'assets' ? 'page' : undefined} onClick={openAssetsPage}>
              <WalletCards size={16} />
              자산 현황
            </button>
            <button className={page === 'ltv' ? 'active' : ''} onClick={() => navigateToPage('ltv')}>
              <Calculator size={16} />
              LTV 계산기
            </button>
            <button className={page === 'visits' ? 'active' : ''} onClick={() => navigateToPage('visits')}>
              <ClipboardList size={16} />
              임장 노트
            </button>
            <button className={page === 'property-checklist' ? 'property-checklist-tab active' : 'property-checklist-tab'} aria-current={page === 'property-checklist' ? 'page' : undefined} onClick={() => navigateToPage('property-checklist')}>
              <ClipboardCheck size={16} /> 매수 체크리스트
            </button>
            <button className={page === 'tips' ? 'active' : ''} onClick={() => navigateToPage('tips')}>
              <FileText size={16} />
              부동산 꿀팁
            </button>
            <button className={page === 'budget' ? 'active' : ''} aria-current={page === 'budget' ? 'page' : undefined} onClick={() => navigateToPage('budget')}>
              <House size={16} /> 내 집 예산
            </button>
            <button className={page === 'home-documents' ? 'active' : ''} aria-current={page === 'home-documents' ? 'page' : undefined} onClick={() => openDocuments('home-documents')}>
              <FolderOpen size={16} /> 주택 서류
            </button>
            <button className={page === 'ledger' ? 'active' : ''} aria-current={page === 'ledger' ? 'page' : undefined} onClick={() => navigateToPage('ledger')}>
              <ReceiptText size={16} /> 결혼 가계부
            </button>
            <button className={page === 'wedding-documents' ? 'active' : ''} aria-current={page === 'wedding-documents' ? 'page' : undefined} onClick={() => openDocuments('wedding-documents')}>
              <FolderOpen size={16} /> 결혼 서류
            </button>
            <button className={page === 'guests' ? 'active' : ''} aria-current={page === 'guests' ? 'page' : undefined} onClick={() => navigateToPage('guests')}>
              <Heart size={16} /> 축의 명단
            </button>
          </nav>
          {page === 'assets' && <MonthPicker value={month} snapshots={snapshots} onChange={changeMonth} />}
          {session && (
            <button className="secondary-button" onClick={signOut}>
              <LogOut size={17} />
              로그아웃
            </button>
          )}
        </div>
      </section>

      {page === 'assets' ? (
        <>
      <AssetSummary key={session?.user.id ?? 'local'} userId={session?.user.id} totals={totals} deltas={summaryDeltas}
        previousMonth={previousSnapshot?.month} change={monthlyGrowth} assetMonth={assetSourceReady && !hasUnsavedChanges ? selectedSnapshot?.month : undefined} />

      <section className="workspace">
        <div className="editor-panel">
          <div className="panel-head">
            <div>
              <p className="section-kicker">Asset Input</p>
              <h2>항목별 금액 입력</h2>
              {hasUnsavedChanges && (
                <span className="draft-status" role="status">
                  <i /> {draftRestored ? '복구된 임시본 · 자동 저장 중' : '저장 전 변경사항 · 자동 임시저장'}
                </span>
              )}
            </div>
            <div className="panel-actions">
              <button className="danger-button" onClick={() => setDeleteModalOpen(true)} disabled={loading || !selectedSnapshot}>
                <Trash2 size={17} />
                {Number(month.slice(5))}월 기록 삭제
              </button>
              <button className="primary-button" onClick={saveSnapshot} disabled={loading}>
                {loading ? <Loader2 className="spin" size={17} /> : <Save size={17} />}
                저장
              </button>
            </div>
          </div>

          <div className="category-add">
            <input
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && addCategory()}
              placeholder="예: 금, 적금, 국내주식"
            />
            <button onClick={addCategory}>
              <Plus size={17} />
              항목 추가
            </button>
          </div>

          <div className="asset-comparison-note">
            <LineChart size={16} />
            {!selectedSnapshot && previousSnapshot
              ? <span><strong>{previousSnapshot.month}</strong> 금액을 이월했습니다. 수정 후 저장하면 <strong>{month}</strong> 기록으로 등록됩니다.</span>
              : previousSnapshot
              ? <span><strong>{previousSnapshot.month}</strong> 대비 항목별 변화를 금액 아래에 표시합니다.</span>
              : <span>이전 기록이 생기면 항목별 증감액이 여기에 표시됩니다.</span>}
          </div>

          <div className="partner-columns">
            {partners.map((owner) => (
              <AssetColumn
                key={owner}
                owner={owner}
                rows={rows.filter((row) => normalizeOwner(row.owner) === owner)}
                previousRows={previousSnapshot?.rows || []}
                comparisonMonth={previousSnapshot?.month || null}
                onUpdate={updateRow}
                onRemove={removeRow}
                onAdd={() => addManualRow(owner)}
              />
            ))}
          </div>

          <p className="status-line">
            <Database size={15} />
            {status ||
              (session
                ? `${session.user.email} 계정으로 Supabase에 연결되었습니다.`
                : 'Supabase 환경값을 넣으면 저장소와 연결됩니다.')}
          </p>
        </div>

        <aside className="insight-panel">
          <div className="panel-head compact">
            <div>
              <p className="section-kicker">Trend</p>
              <h2>월별 자산 추이</h2>
            </div>
            <button className="icon-button" onClick={() => setTrendModalOpen(true)} title="월별 자산 추이 크게 보기">
              <Maximize2 size={18} />
            </button>
          </div>

          <MonthlyTrendChart snapshots={snapshots} />

          <ItemTrendChart snapshots={snapshots} currentMonth={month} />

          <div className="bar-list">
            <div className="side-section-head">
              <h3 className="side-section-title">항목별 비중</h3>
              <button className="text-button" onClick={() => setCategoryModalOpen(true)}>
                <Eye size={15} />
                전체보기
              </button>
            </div>
            {categoryEntries.length === 0 ? (
              <p className="empty">금액을 입력하면 항목별 비중이 표시됩니다.</p>
            ) : (
              categoryEntries.slice(0, 6).map(([category, amount]) => (
                <CategoryBar key={category} category={category} amount={amount} maxAmount={maxCategory} />
              ))
            )}
          </div>

          <div className="history-list">
            <h3>저장된 월</h3>
            {snapshots.map((snapshot) => {
              const total = snapshotTotal(snapshot);
              return (
                <button key={snapshot.month} onClick={() => applySnapshot(snapshot)}>
                  <span>{snapshot.month}</span>
                  <strong>{formatWon(total)}</strong>
                </button>
              );
            })}
          </div>
        </aside>
      </section>

      {categoryModalOpen && (
        <Modal title={`${month} 항목별 비중`} onClose={() => setCategoryModalOpen(false)}>
          <div className="category-modal-list">
            {categoryEntries.map(([category, amount]) => (
              <CategoryBar key={category} category={category} amount={amount} maxAmount={maxCategory} showPercent total={totals.combined} />
            ))}
          </div>
        </Modal>
      )}

      {trendModalOpen && (
        <Modal title="월별 자산 추이" size="wide" onClose={() => setTrendModalOpen(false)}>
          <MonthlyTrendChart snapshots={snapshots} large />
        </Modal>
      )}

      {celebration && (
        <CelebrationModal data={celebration} onClose={() => setCelebration(null)} />
      )}

      {deleteModalOpen && (
        <DeleteSnapshotModal month={month} onClose={() => setDeleteModalOpen(false)} onConfirm={deleteSnapshot} />
      )}

        </>
      ) : page === 'ltv' ? (
        <LtvCalculator />
      ) : page === 'visits' ? (
        <VisitBoard session={session} />
      ) : ['budget', 'ledger', 'property-checklist', 'wedding-documents', 'home-documents'].includes(page) ? (
        <HomePlanningPages key={session?.user.id} page={page} userId={session?.user.id} userEmail={session?.user.email} assetTotal={budgetSnapshot ? snapshotTotal(budgetSnapshot) : null} assetMonth={budgetSnapshot?.month} assetLoading={!assetSourceReady && loading}
          documentLinkId={documentLinkId} onOpenWeddingDocuments={(id) => openDocuments('wedding-documents', id)}
          onOpenHomeDocuments={(id) => openDocuments('home-documents', id)} />
      ) : page === 'guests' ? (
        <WeddingGuestsPage key={session?.user.id} userId={session?.user.id} owners={partners} />
      ) : (
        <TipsBoard session={session} />
      )}

      {pendingNavigation && (
        <UnsavedChangesModal
          month={month}
          onClose={() => setPendingNavigation(null)}
          onDiscard={discardAndContinue}
        />
      )}
    </main>
  );
}

function MonthPicker({ value, snapshots, onChange }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number(value.slice(0, 4)));
  const pickerRef = useRef(null);
  const availableMonths = new Set(snapshots.map((snapshot) => snapshot.month));
  const monthLabel = value.replace('-', '.');

  useEffect(() => {
    setYear(Number(value.slice(0, 4)));
  }, [value]);

  useEffect(() => {
    if (!open) return undefined;

    function closeOnOutsideClick(event) {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [open]);

  function selectMonth(monthIndex) {
    onChange(`${year}-${String(monthIndex + 1).padStart(2, '0')}`);
    setOpen(false);
  }

  return (
    <div className="month-picker" ref={pickerRef}>
      <button className="month-trigger" onClick={() => setOpen((current) => !current)}>
        <CalendarDays size={18} />
        <span>{monthLabel}</span>
      </button>
      {open && (
        <div className="month-popover">
          <div className="month-popover-head">
            <button onClick={() => setYear((current) => current - 1)} title="이전 연도">
              <ChevronLeft size={16} />
            </button>
            <strong>{year}</strong>
            <button onClick={() => setYear((current) => current + 1)} title="다음 연도">
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="month-grid">
            {Array.from({ length: 12 }, (_, index) => {
              const option = `${year}-${String(index + 1).padStart(2, '0')}`;
              return (
                <button
                  key={option}
                  className={`${option === value ? 'active' : ''} ${availableMonths.has(option) ? 'has-data' : ''}`}
                  onClick={() => selectMonth(index)}
                >
                  {index + 1}월
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function AuthScreen() {
  const [email, setEmail] = useState(() => localStorage.getItem(savedEmailKey) || '');
  const [password, setPassword] = useState('');
  const [rememberEmail, setRememberEmail] = useState(() => Boolean(localStorage.getItem(savedEmailKey)));
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function signIn(event) {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    clearStoredSupabaseSession();

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setMessage('로그인에 실패했습니다. 오래된 세션은 정리했으니 이메일과 비밀번호를 다시 확인해주세요.');
    } else {
      if (rememberEmail) {
        localStorage.setItem(savedEmailKey, email.trim());
      } else {
        localStorage.removeItem(savedEmailKey);
      }
      const { data } = await supabase.auth.getSession();
      await writeActivityLogEntry({ session: data.session, action: 'login' });
    }
    setLoading(false);
  }

  return (
    <main className="app-shell auth-layout">
      <form className="auth-card" onSubmit={signIn}>
        <div className="auth-topline">
          <span>IW UJ</span>
        </div>
        <h1 className="auth-title">
          <Home className="auth-title-icon" size={42} />
          우리집 마련
        </h1>
        <p className="auth-copy">등록된 계정으로 월별 자산 현황을 확인하세요.</p>
        <label>
          이메일
          <span>
            <Mail size={17} />
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
          </span>
        </label>
        <label>
          비밀번호
          <span>
            <Lock size={17} />
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Supabase Auth 비밀번호" required />
          </span>
        </label>
        <label className="auth-option">
          <input type="checkbox" checked={rememberEmail} onChange={(event) => setRememberEmail(event.target.checked)} />
          <span>아이디 저장</span>
          <small>로그인 상태는 브라우저 세션에 자동으로 유지됩니다.</small>
        </label>
        <button className="primary-button auth-submit" type="submit" disabled={loading}>
          {loading ? <Loader2 className="spin" size={17} /> : <Lock size={17} />}
          로그인
        </button>
        {message && <p className="auth-message">{message}</p>}
      </form>
    </main>
  );
}

function AssetSummary({ userId, totals, deltas, assetMonth, previousMonth, change }) {
  const plan = usePlanningDocument('home_budget', userId, emptyAssetPlan, { readOnly: true });
  const purpose = assetMonth && plan.mode === 'cloud' && plan.scope === 'shared'
    ? assetPurposeSpending(plan.savedData, assetMonth, previousMonth, change) : null;
  const current = purpose?.reflected;
  const period = purpose?.comparison;
  const hasBreakdown = Boolean(period && (period.wedding || period.home || period.weddingIncomplete));
  const plannedDecrease = change < 0 && (period?.wedding ?? 0) + (period?.home ?? 0) > 0;
  const combinedDelta = plannedDecrease && deltas.combined ? { ...deltas.combined, tone: 'purpose' } : deltas.combined;

  return <section className="summary-grid" aria-label="자산 요약">
    <SummaryCard icon={<CircleDollarSign />} label="합산 자산" value={totals.combined} delta={combinedDelta} ticker tone="strong">
      {current && (current.wedding > 0 || current.home > 0) && <dl className="summary-purpose" aria-label="자산에 반영된 누적 지출">
        {current.wedding > 0 && <div data-purpose="wedding"><dt>결혼·신혼여행비 누적</dt><dd>{formatWon(current.wedding)}</dd></div>}
        {current.home > 0 && <div data-purpose="home"><dt>집값 자기자금 납부 누적</dt><dd>{formatWon(current.home)}</dd></div>}
      </dl>}
    </SummaryCard>
    <SummaryCard icon={<Users />} label="인웅 자산" value={totals.byOwner['인웅']} delta={deltas.inwoong} ticker />
    <SummaryCard icon={<WalletCards />} label="운정 자산" value={totals.byOwner['운정']} delta={deltas.woonjung} ticker />
    <SummaryCard icon={change >= 0 ? <ArrowUpRight /> : <ArrowDownRight />} label={previousMonth ? `${previousMonth} 대비` : '전월 대비'}
      value={change} ticker accent={plannedDecrease ? 'purpose' : change >= 0 ? 'up' : 'down'}>
      {hasBreakdown && <dl className="summary-purpose" aria-label="비교 기간 자산 변동 내역">
        {period.wedding !== null && period.wedding !== 0 && <div data-purpose="wedding"><dt>결혼·신혼여행비</dt><dd>{formatSignedWon(-period.wedding)}</dd></div>}
        {period.home !== 0 && <div data-purpose="home"><dt>집값 자기자금 납부</dt><dd>{formatSignedWon(-period.home)}</dd></div>}
        {period.weddingIncomplete && <div data-purpose="wedding"><dt>결혼비 비교</dt><dd>기록 부족</dd></div>}
        {(period.wedding || period.home) ? <div><dt>{period.weddingIncomplete ? '미분류 변동' : '그 외 변동'}</dt><dd>{formatSignedWon(period.other)}</dd></div> : null}
      </dl>}
    </SummaryCard>
  </section>;
}

function SummaryCard({ icon, label, value, delta, tone, accent, ticker, children }) {
  return (
    <article className={`summary-card ${tone || ''} ${accent || ''}`}>
      <div className="card-icon">{icon}</div>
      <span>{label}</span>
      <div className="summary-value-row">
        <strong>{ticker ? <AnimatedWon value={value} /> : formatWon(value)}</strong>
        {delta && (
          <em className={`summary-delta ${delta.tone}`}>
            {formatSignedWon(delta.amount)}
            <small>{formatPercent(delta.percent)}</small>
          </em>
        )}
      </div>
      {children}
    </article>
  );
}

function AnimatedWon({ value }) {
  const [displayValue, setDisplayValue] = useState(value || 0);

  useEffect(() => {
    const start = displayValue;
    const end = value || 0;
    const duration = 650;
    let frameId;
    let startTime;

    function tick(timestamp) {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(start + (end - start) * eased);
      if (progress < 1) frameId = requestAnimationFrame(tick);
    }

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  return <span className="ticker-number">{formatWon(displayValue)}</span>;
}

function TipsBoard({ session }) {
  const [posts, setPosts] = useState([]);
  const [postPage, setPostPage] = useState(1);
  const [selectedPost, setSelectedPost] = useState(null);
  const [checkedPostIds, setCheckedPostIds] = useState([]);
  const [editorPost, setEditorPost] = useState(null);
  const [deletePost, setDeletePost] = useState(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [toast, setToast] = useState(null);
  const postsPerPage = 8;
  const totalPostPages = Math.max(1, Math.ceil(posts.length / postsPerPage));
  const visiblePosts = posts.slice((postPage - 1) * postsPerPage, postPage * postsPerPage);

  useEffect(() => {
    loadPosts();
  }, []);

  useEffect(() => {
    setPostPage((current) => Math.min(current, totalPostPages));
  }, [totalPostPages]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  function showToast(message, type = 'success') {
    setToast({ message, type });
  }

  async function loadPosts() {
    if (!isSupabaseReady) {
      setMessage('Supabase 연결 후 게시글을 저장할 수 있습니다.');
      setLoaded(true);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('real_estate_tips')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('updated_at', { ascending: false });

      if (error) {
        setMessage(`게시글을 불러오지 못했습니다. Supabase SQL을 실행했는지 확인해주세요. (${error.message})`);
      } else {
        setPosts(data || []);
        setPostPage(1);
        setMessage(data?.length ? '게시글을 불러왔습니다.' : '아직 작성된 글이 없습니다.');
      }
    } catch (error) {
      setMessage(`게시글을 불러오지 못했습니다. (${error.message})`);
    } finally {
      setLoaded(true);
      setLoading(false);
    }
  }

  async function verifyCredential({ email, password }) {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { ok: false, message: '이메일 또는 비밀번호가 맞지 않습니다.' };
    return { ok: true };
  }

  async function savePost({ post }) {
    const payload = {
      title: post.title.trim(),
      excerpt: stripHtml(post.content).slice(0, 160),
      content: sanitizeEditorHtml(post.content),
      author_email: session?.user?.email || '',
      updated_at: new Date().toISOString(),
    };

    const wasEditing = Boolean(editorPost?.id);
    const query = editorPost?.id
      ? supabase.from('real_estate_tips').update(payload).eq('id', editorPost.id).select().single()
      : supabase.from('real_estate_tips').insert({ ...payload, created_at: new Date().toISOString() }).select().single();

    const { data, error } = await query;
    if (error) return { ok: false, message: `저장 실패: ${error.message}` };

    await loadPosts();
    setSelectedPost(null);
    setEditorPost(null);
    setMessage(wasEditing ? '게시글을 수정했습니다.' : '게시글을 저장했습니다.');
    showToast(wasEditing ? '수정 완료' : '작성 완료', wasEditing ? 'info' : 'success');
    return { ok: true };
  }

  async function togglePinned(post) {
    const { data, error } = await supabase
      .from('real_estate_tips')
      .update({ is_pinned: !post.is_pinned, updated_at: new Date().toISOString() })
      .eq('id', post.id)
      .select()
      .single();
    if (error) {
      showToast(`하트 변경 실패: ${error.message}`, 'error');
      return;
    }
    setPosts((current) => current
      .map((item) => (item.id === data.id ? data : item))
      .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || new Date(b.updated_at) - new Date(a.updated_at)));
    showToast(data.is_pinned ? '상단 고정했어요' : '상단 고정을 해제했어요', 'info');
  }

  async function removePost({ email, password }) {
    const auth = await verifyCredential({ email, password });
    if (!auth.ok) return auth;

    const { error } = await supabase.from('real_estate_tips').delete().eq('id', deletePost.id);
    if (error) return { ok: false, message: `삭제 실패: ${error.message}` };

    await loadPosts();
    if (selectedPost?.id === deletePost.id) setSelectedPost(null);
    setCheckedPostIds((current) => current.filter((id) => id !== deletePost.id));
    setDeletePost(null);
    setMessage('게시글을 삭제했습니다.');
    showToast('삭제 완료', 'danger');
    return { ok: true };
  }

  async function removeSelectedPosts({ email, password }) {
    const auth = await verifyCredential({ email, password });
    if (!auth.ok) return auth;

    const { error } = await supabase.from('real_estate_tips').delete().in('id', checkedPostIds);
    if (error) {
      return { ok: false, message: `선택 삭제 실패: ${error.message}` };
    }

    await loadPosts();
    if (selectedPost && checkedPostIds.includes(selectedPost.id)) setSelectedPost(null);
    setCheckedPostIds([]);
    setBulkDeleteOpen(false);
    setMessage('선택한 게시글을 삭제했습니다.');
    showToast('선택 삭제 완료', 'danger');
    return { ok: true };
  }

  function toggleCheckedPost(id) {
    setCheckedPostIds((current) => (
      current.includes(id) ? current.filter((postId) => postId !== id) : [...current, id]
    ));
  }

  function openNewPost() {
    setEditorPost({ title: '', content: emptyTipContent });
  }

  if (editorPost) {
    return (
      <TipEditorPage
        session={session}
        post={editorPost}
        onClose={() => setEditorPost(null)}
        onSubmit={savePost}
      />
    );
  }

  return (
    <section className="tips-page">
      <div className="tips-hero">
        <div>
          <p className="section-kicker">Real Estate Notes</p>
          <h2>부동산 꿀팁 보드</h2>
          <p>청약, 대출, 계약, 세금처럼 다시 찾아볼 내용을 사진과 함께 정리해두는 공간입니다.</p>
        </div>
      </div>

      <section className="tips-list-page">
          <div className="tips-list-head">
            <div>
              <p className="section-kicker">Saved Tips</p>
              <h3>작성한 리스트</h3>
              <span className="tips-count">총 {posts.length}개 · {postPage}/{totalPostPages}페이지</span>
            </div>
            {posts.length > 0 && (
              <div className="tips-list-actions">
                <button className="primary-button" onClick={openNewPost}>
                  <Plus size={17} />
                  글 작성
                </button>
                <button className="danger-button" onClick={() => setBulkDeleteOpen(true)} disabled={checkedPostIds.length === 0}>
                  <Trash2 size={17} />
                  선택 삭제 {checkedPostIds.length ? checkedPostIds.length : ''}
                </button>
              </div>
            )}
            {loading && <Loader2 className="spin" size={18} />}
          </div>
          <div className="tips-list">
            {!loaded ? (
              <BoardLoadingState label="부동산 꿀팁을 불러오는 중입니다" />
            ) : posts.length === 0 ? (
              <TipsEmptyState onCreate={openNewPost} />
            ) : visiblePosts.map((post) => (
              <article
                key={post.id}
                className={`tip-list-card ${selectedPost?.id === post.id ? 'active' : ''}`}
                onClick={() => setSelectedPost(post)}
              >
                <label className="tip-check" onClick={(event) => event.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={checkedPostIds.includes(post.id)}
                    onChange={() => toggleCheckedPost(post.id)}
                  />
                  <span />
                </label>
                <button
                  type="button"
                  className={`tip-heart ${post.is_pinned ? 'active' : ''}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    togglePinned(post);
                  }}
                  title={post.is_pinned ? '상단 고정 해제' : '상단에 고정'}
                >
                  <Heart size={17} fill={post.is_pinned ? 'currentColor' : 'none'} />
                </button>
                <strong>{post.title}</strong>
                <span>{post.excerpt || '내용 미리보기가 없습니다.'}</span>
                <small>{formatDateTime(post.updated_at)}</small>
              </article>
            ))}
          </div>
          {posts.length > postsPerPage && (
            <div className="tips-pagination">
              <button onClick={() => setPostPage((current) => Math.max(1, current - 1))} disabled={postPage === 1}>
                이전
              </button>
              {Array.from({ length: totalPostPages }, (_, index) => index + 1).map((page) => (
                <button
                  key={page}
                  className={page === postPage ? 'active' : ''}
                  onClick={() => setPostPage(page)}
                >
                  {page}
                </button>
              ))}
              <button onClick={() => setPostPage((current) => Math.min(totalPostPages, current + 1))} disabled={postPage === totalPostPages}>
                다음
              </button>
            </div>
          )}
          <p className="status-line">
            <Database size={15} />
            {message || `${session?.user?.email || ''} 계정으로 연결되었습니다.`}
          </p>
      </section>

      {selectedPost && (
        <TipDetailModal
          post={selectedPost}
          onClose={() => setSelectedPost(null)}
          onEdit={() => setEditorPost(selectedPost)}
          onDelete={() => setDeletePost(selectedPost)}
        />
      )}

      {deletePost && (
        <TipDeleteModal
          post={deletePost}
          onClose={() => setDeletePost(null)}
          onConfirm={removePost}
        />
      )}
      {bulkDeleteOpen && (
        <TipBulkDeleteModal
          count={checkedPostIds.length}
          onClose={() => setBulkDeleteOpen(false)}
          onConfirm={removeSelectedPosts}
        />
      )}
      {toast && (
        <div className={`app-toast ${toast.type}`} role="status" aria-live="polite">
          <span>{toast.message}</span>
          <i aria-hidden="true" />
        </div>
      )}
    </section>
  );
}

function TipsEmptyState({ onCreate }) {
  return (
    <div className="tips-empty-card">
      <div className="empty-orbit" aria-hidden="true">
        <span />
        <span />
        <FileText size={42} />
      </div>
      <p className="section-kicker">First Note</p>
      <h3>아직 저장된 꿀팁이 없습니다</h3>
      <p>청약 조건, 대출 메모, 계약 체크리스트처럼 다시 볼 내용을 첫 글로 남겨보세요.</p>
      <button className="empty-create-button" onClick={onCreate}>
        <Sparkles size={18} />
        첫 글 작성
        <ArrowUpRight size={17} />
      </button>
    </div>
  );
}

function BoardLoadingState({ label }) {
  return (
    <div className="board-loading-card">
      <Loader2 className="spin" size={24} />
      <strong>{label}</strong>
      <span>저장된 내용을 확인하는 중입니다.</span>
    </div>
  );
}

function TipDetailModal({ post, onClose, onEdit, onDelete }) {
  return (
    <Modal title="" size="tip-detail" onClose={onClose}>
      <div className="tip-detail-head">
        <div>
          <p className="section-kicker">{formatDateTime(post.updated_at)}</p>
          <h2>{post.title}</h2>
          <span>{post.author_email}</span>
        </div>
        <div className="tip-actions">
          <button className="secondary-button" onClick={onEdit}>
            <Edit3 size={16} />
            수정
          </button>
          <button className="danger-button" onClick={onDelete}>
            <Trash2 size={16} />
            삭제
          </button>
        </div>
      </div>
      <article className="tip-content" dangerouslySetInnerHTML={{ __html: sanitizeEditorHtml(post.content) }} />
    </Modal>
  );
}

function TipEditorPage({ session, post, onClose, onSubmit }) {
  const [title, setTitle] = useState(post.title || '');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileRef = useRef(null);
  const editor = useEditor({
    extensions: [StarterKit, Image.configure({ inline: false, allowBase64: false })],
    content: post.content || emptyTipContent,
    editorProps: {
      attributes: {
        class: 'tip-editor-content',
      },
    },
  });

  async function addImage(event) {
    const file = event.target.files?.[0];
    if (!file || !editor) return;
    if (!session?.user?.id) {
      setMessage('이미지를 올리려면 먼저 로그인되어 있어야 합니다.');
      event.target.value = '';
      return;
    }

    setUploadingImage(true);
    setMessage('');
    const extension = file.name.includes('.') ? file.name.split('.').pop() : 'jpg';
    const path = `${session.user.id}/${Date.now()}-${safeFileName(file.name || `image.${extension}`)}`;
    const { error } = await supabase.storage.from(tipImageBucket).upload(path, file, {
      cacheControl: '31536000',
      upsert: false,
    });

    if (error) {
      setMessage(`이미지 업로드 실패: ${error.message}. Supabase Storage SQL을 실행했는지 확인해주세요.`);
    } else {
      const { data } = supabase.storage.from(tipImageBucket).getPublicUrl(path);
      editor.chain().focus().setImage({ src: data.publicUrl, alt: file.name }).run();
    }
    setUploadingImage(false);
    event.target.value = '';
  }

  async function submit(event) {
    event.preventDefault();
    if (!title.trim()) {
      setMessage('제목을 입력해주세요.');
      return;
    }

    setSaving(true);
    setMessage('');
    const result = await onSubmit({
      post: { title, content: editor?.getHTML() || emptyTipContent },
    });
    if (!result.ok) setMessage(result.message);
    setSaving(false);
  }

  return (
    <section className="tip-editor-page">
      <div className="tip-editor-page-head">
        <div>
          <p className="section-kicker">Real Estate Editor</p>
          <h2>{post.id ? '게시글 수정' : '게시글 작성'}</h2>
        </div>
        <button className="secondary-button" onClick={onClose} type="button">
          <X size={17} />
          목록으로
        </button>
      </div>
      <form className="tip-editor-form" onSubmit={submit}>
        <label>
          제목
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="예: 신혼부부 특공 체크리스트" />
        </label>

        <div className="tip-editor-toolbar">
          <button type="button" className={editor?.isActive('bold') ? 'active' : ''} onClick={() => editor?.chain().focus().toggleBold().run()}>B</button>
          <button type="button" className={editor?.isActive('italic') ? 'active' : ''} onClick={() => editor?.chain().focus().toggleItalic().run()}>I</button>
          <button type="button" onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>H2</button>
          <button type="button" onClick={() => editor?.chain().focus().toggleBulletList().run()}>목록</button>
          <button type="button" onClick={() => fileRef.current?.click()}>
            {uploadingImage ? <Loader2 className="spin" size={16} /> : <ImagePlus size={16} />}
            사진
          </button>
          <input ref={fileRef} type="file" accept="image/*" onChange={addImage} hidden />
        </div>

        <div className="tip-editor-shell">
          <EditorContent editor={editor} />
        </div>
        {message && <p className="auth-message">{message}</p>}
        <div className="modal-actions">
          <button className="secondary-button" type="button" onClick={onClose}>취소</button>
          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? <Loader2 className="spin" size={17} /> : <Save size={17} />}
            저장
          </button>
        </div>
      </form>
    </section>
  );
}

function TipDeleteModal({ post, onClose, onConfirm }) {
  return (
    <CredentialDeleteModal
      title="게시글 삭제"
      headline={post.title}
      description="삭제하려면 등록된 계정의 이메일과 비밀번호를 입력해주세요."
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

function TipBulkDeleteModal({ count, onClose, onConfirm }) {
  return (
    <CredentialDeleteModal
      title="선택 게시글 삭제"
      headline={`선택한 게시글 ${count}개를 삭제합니다.`}
      description="삭제하려면 등록된 계정의 이메일과 비밀번호를 입력해주세요."
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

function CredentialDeleteModal({ title, headline, description, onClose, onConfirm }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    const result = await onConfirm({ email, password });
    if (!result.ok) setMessage(result.message);
    setLoaded(true);
    setLoading(false);
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form className="delete-confirm-form" onSubmit={submit}>
        <div className="delete-warning">
          <Trash2 size={20} />
          <div>
            <strong>{headline}</strong>
            <p>{description}</p>
          </div>
        </div>
        <label>
          이메일
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
        </label>
        <label>
          비밀번호
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="비밀번호" required />
        </label>
        {message && <p className="auth-message">{message}</p>}
        <div className="modal-actions">
          <button className="secondary-button" type="button" onClick={onClose}>취소</button>
          <button className="danger-button solid" type="submit" disabled={loading}>
            {loading ? <Loader2 className="spin" size={17} /> : <Trash2 size={17} />}
            삭제
          </button>
        </div>
      </form>
    </Modal>
  );
}

function createEmptyVisitRecord() {
  return {
    apartment_name: '',
    address: '',
    visit_date: new Date().toISOString().slice(0, 10),
    purpose: '실거주',
    score: 3,
    map_url: '',
    lat: '',
    lng: '',
    summary: '',
    photos: [],
    sections: JSON.parse(JSON.stringify(emptyVisitSections)),
  };
}

function normalizeVisitRecord(record) {
  return {
    ...createEmptyVisitRecord(),
    ...record,
    photos: Array.isArray(record?.photos) ? record.photos : [],
    sections: {
      ...JSON.parse(JSON.stringify(emptyVisitSections)),
      ...(record?.sections || {}),
    },
  };
}

function VisitBoard({ session }) {
  const [visits, setVisits] = useState([]);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [editorVisit, setEditorVisit] = useState(null);
  const [deleteVisit, setDeleteVisit] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    loadVisits();
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  function showToast(nextMessage, type = 'success') {
    setToast({ message: nextMessage, type });
  }

  async function loadVisits() {
    if (!isSupabaseReady) {
      setMessage('Supabase 연결 후 임장 노트를 저장할 수 있습니다.');
      setLoaded(true);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('real_estate_visits')
        .select('*')
        .order('visit_date', { ascending: false })
        .order('updated_at', { ascending: false });

      if (error) {
        setMessage(`임장 노트를 불러오지 못했습니다. Supabase SQL을 실행했는지 확인해주세요. (${error.message})`);
      } else {
        setVisits(data || []);
        setMessage(data?.length ? '임장 노트를 불러왔습니다.' : '아직 저장된 임장 노트가 없습니다.');
      }
    } catch (error) {
      setMessage(`임장 노트를 불러오지 못했습니다. (${error.message})`);
    } finally {
      setLoaded(true);
      setLoading(false);
    }
  }

  async function verifyCredential({ email, password }) {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { ok: false, message: '이메일 또는 비밀번호가 맞지 않습니다.' };
    return { ok: true };
  }

  async function saveVisit(record) {
    const normalized = normalizeVisitRecord(record);
    const coordinates = await resolveVisitCoordinates(normalized);
    const payload = {
      apartment_name: normalized.apartment_name.trim(),
      address: normalized.address.trim(),
      visit_date: normalized.visit_date,
      purpose: normalized.purpose,
      score: Number(normalized.score) || 0,
      map_url: normalized.map_url || '',
      lat: coordinates ? coordinates.lat : null,
      lng: coordinates ? coordinates.lng : null,
      summary: normalized.summary.trim(),
      photos: normalized.photos || [],
      sections: normalized.sections,
      author_email: session?.user?.email || '',
      updated_at: new Date().toISOString(),
    };

    const wasEditing = Boolean(record.id);
    const query = record.id
      ? supabase.from('real_estate_visits').update(payload).eq('id', record.id).select().single()
      : supabase.from('real_estate_visits').insert({ ...payload, created_at: new Date().toISOString() }).select().single();

    const { error } = await query;
    if (error) return { ok: false, message: `저장 실패: ${error.message}` };

    await loadVisits();
    setEditorVisit(null);
    setSelectedVisit(null);
    showToast(wasEditing ? '임장 노트 수정 완료' : '임장 노트 저장 완료', wasEditing ? 'info' : 'success');
    return { ok: true };
  }

  async function removeVisit({ email, password }) {
    const auth = await verifyCredential({ email, password });
    if (!auth.ok) return auth;

    const { error } = await supabase.from('real_estate_visits').delete().eq('id', deleteVisit.id);
    if (error) return { ok: false, message: `삭제 실패: ${error.message}` };

    await loadVisits();
    if (selectedVisit?.id === deleteVisit.id) setSelectedVisit(null);
    setDeleteVisit(null);
    showToast('임장 노트 삭제 완료', 'danger');
    return { ok: true };
  }

  if (editorVisit) {
    return (
      <VisitEditorPage
        session={session}
        visit={editorVisit}
        onClose={() => setEditorVisit(null)}
        onSubmit={saveVisit}
      />
    );
  }

  return (
    <section className="visits-page">
      <div className="visits-hero">
        <div>
          <p className="section-kicker">Field Notes</p>
          <h2>임장 노트 보드</h2>
          <p>단지 분위기, 역과의 거리, 상권, 부동산에서 들은 이야기까지 같은 기준으로 남겨두는 현장 기록장입니다.</p>
        </div>
        <button className="primary-button" onClick={() => setEditorVisit(createEmptyVisitRecord())}>
          <Plus size={17} />
          임장 노트 작성
        </button>
      </div>

      <section className="visits-list-page">
        <div className="tips-list-head">
          <div>
            <p className="section-kicker">Saved Visits</p>
            <h3>다녀온 단지</h3>
            <span className="tips-count">총 {visits.length}개 기록</span>
          </div>
          {loading && <Loader2 className="spin" size={18} />}
        </div>

        <div className="visit-grid">
          {!loaded ? (
            <BoardLoadingState label="임장 노트를 불러오는 중입니다" />
          ) : visits.length === 0 ? (
            <VisitEmptyState onCreate={() => setEditorVisit(createEmptyVisitRecord())} />
          ) : visits.map((visit) => (
            <button key={visit.id} className="visit-card" onClick={() => setSelectedVisit(visit)}>
              {Array.isArray(visit.photos) && visit.photos[0]?.url && (
                <img className="visit-card-photo" src={visit.photos[0].url} alt={`${visit.apartment_name} 임장 사진`} />
              )}
              <span className="visit-score"><StaticStarRating value={visit.score || 0} /> {visit.score || 0}/5</span>
              <strong>{visit.apartment_name}</strong>
              <em>{visit.address || '주소 미입력'}</em>
              <p>{visit.summary || stripHtml(Object.values(visit.sections || {}).flatMap((section) => Object.values(section || {})).join(' ')).slice(0, 90) || '기록 요약이 없습니다.'}</p>
              <small>{visit.visit_date || formatDateTime(visit.updated_at)} · {visit.purpose || '목적 미정'}</small>
            </button>
          ))}
        </div>

        <p className="status-line">
          <Database size={15} />
          {message}
        </p>
      </section>

      {selectedVisit && (
        <VisitDetailModal
          visit={selectedVisit}
          onClose={() => setSelectedVisit(null)}
          onEdit={() => setEditorVisit(normalizeVisitRecord(selectedVisit))}
          onDelete={() => setDeleteVisit(selectedVisit)}
        />
      )}

      {deleteVisit && (
        <CredentialDeleteModal
          title="임장 노트 삭제"
          headline={`${deleteVisit.apartment_name} 기록을 삭제합니다.`}
          description="삭제하려면 등록된 계정의 이메일과 비밀번호를 입력해주세요."
          onClose={() => setDeleteVisit(null)}
          onConfirm={removeVisit}
        />
      )}

      {toast && (
        <div className={`app-toast ${toast.type}`} role="status" aria-live="polite">
          <span>{toast.message}</span>
          <i aria-hidden="true" />
        </div>
      )}
    </section>
  );
}

function VisitEmptyState({ onCreate }) {
  return (
    <div className="tips-empty-card visit-empty-card">
      <div className="empty-orbit" aria-hidden="true">
        <span />
        <span />
        <ClipboardList size={42} />
      </div>
      <p className="section-kicker">First Visit</p>
      <h3>첫 임장 노트를 남겨보세요</h3>
      <p>임장 전 준비부터 다녀온 뒤 판단까지 한 번에 정리할 수 있게 기준을 잡아두었습니다.</p>
      <button className="empty-create-button" onClick={onCreate}>
        <Sparkles size={18} />
        임장 노트 작성
        <ArrowUpRight size={17} />
      </button>
    </div>
  );
}

function StarRatingInput({ value, onChange }) {
  const [hoverValue, setHoverValue] = useState(null);
  const savedValue = Number(value);
  const activeValue = hoverValue ?? (Number.isFinite(savedValue) ? savedValue : 0);

  function valueFromPointer(event, index) {
    const rect = event.currentTarget.getBoundingClientRect();
    const isHalf = event.clientX - rect.left <= rect.width / 2;
    return index + (isHalf ? 0.5 : 1);
  }

  return (
    <div className="star-rating-input" onMouseLeave={() => setHoverValue(null)}>
      <div className="star-row" role="radiogroup" aria-label="총점">
        {Array.from({ length: 5 }, (_, index) => {
          const fill = Math.max(0, Math.min(1, activeValue - index)) * 100;
          return (
            <button
              key={index}
              type="button"
              className="star-button"
              onMouseMove={(event) => setHoverValue(valueFromPointer(event, index))}
              onFocus={() => setHoverValue(index + 1)}
              onBlur={() => setHoverValue(null)}
              onClick={(event) => onChange(valueFromPointer(event, index))}
              aria-label={`${index + 1}점`}
            >
              <StarGlyph fill={fill} />
            </button>
          );
        })}
      </div>
      <strong>{activeValue.toFixed(1)} / 5</strong>
    </div>
  );
}

function StaticStarRating({ value }) {
  const rating = Number(value) || 0;
  return (
    <span className="static-star-rating" aria-label={`${rating}점`}>
      {Array.from({ length: 5 }, (_, index) => {
        const fill = Math.max(0, Math.min(1, rating - index)) * 100;
        return (
          <span className="static-star" key={index}>
            <StarGlyph fill={fill} />
          </span>
        );
      })}
    </span>
  );
}

function StarGlyph({ fill }) {
  return (
    <span className="star-glyph" style={{ '--fill': `${fill}%` }}>
      ★
    </span>
  );
}

function VisitPurposeSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const selectRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    function closeOnOutsideClick(event) {
      if (selectRef.current && !selectRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [open]);

  return (
    <div className={`visit-select ${open ? 'open' : ''}`} ref={selectRef}>
      <button type="button" className="visit-select-trigger" onClick={() => setOpen((current) => !current)}>
        <span>{value}</span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="visit-select-menu">
          {visitPurposeOptions.map((option) => (
            <button
              key={option}
              type="button"
              className={option === value ? 'active' : ''}
              onClick={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function VisitDatePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const dateRef = useRef(null);
  const selectedDate = value ? new Date(`${value}T00:00:00`) : new Date();
  const [viewDate, setViewDate] = useState(selectedDate);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  useEffect(() => {
    if (!open) return undefined;

    function closeOnOutsideClick(event) {
      if (dateRef.current && !dateRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [open]);

  function moveMonth(amount) {
    setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  }

  function selectDay(day) {
    const nextDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    onChange(nextDate);
    setOpen(false);
  }

  return (
    <div className="visit-date-picker" ref={dateRef}>
      <button type="button" className="visit-date-trigger" onClick={() => setOpen((current) => !current)}>
        <CalendarDays size={17} />
        <span>{value || '방문일 선택'}</span>
      </button>
      {open && (
        <div className="visit-date-popover">
          <div className="month-popover-head">
            <button type="button" onClick={() => moveMonth(-1)} title="이전 달">
              <ChevronLeft size={16} />
            </button>
            <strong>{year}.{String(month + 1).padStart(2, '0')}</strong>
            <button type="button" onClick={() => moveMonth(1)} title="다음 달">
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="visit-weekdays">
            {['일', '월', '화', '수', '목', '금', '토'].map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="visit-date-grid">
            {cells.map((day, index) => (
              day ? (
                <button
                  type="button"
                  key={`${year}-${month}-${day}`}
                  className={value === `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` ? 'active' : ''}
                  onClick={() => selectDay(day)}
                >
                  {day}
                </button>
              ) : <span key={`empty-${index}`} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function VisitEditorPage({ session, visit, onClose, onSubmit }) {
  const [draft, setDraft] = useState(normalizeVisitRecord(visit));
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showCoordinateGuide, setShowCoordinateGuide] = useState(false);
  const visitPhotoRef = useRef(null);

  function updateField(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function updateMapUrl(value) {
    const coordinates = parseMapCoordinates(value);
    setDraft((current) => ({
      ...current,
      map_url: value,
      ...(coordinates
        ? {
          lat: String(coordinates.lat),
          lng: String(coordinates.lng),
        }
        : {}),
    }));
  }

  function updateSection(sectionKey, fieldKey, value) {
    setDraft((current) => ({
      ...current,
      sections: {
        ...current.sections,
        [sectionKey]: {
          ...current.sections[sectionKey],
          [fieldKey]: value,
        },
      },
    }));
  }

  async function addVisitPhotos(event) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    if (!session?.user?.id) {
      setMessage('사진을 올리려면 먼저 로그인되어 있어야 합니다.');
      event.target.value = '';
      return;
    }

    setUploadingPhoto(true);
    setMessage('');
    const uploadedPhotos = [];

    for (const file of files) {
      const extension = file.name.includes('.') ? file.name.split('.').pop() : 'jpg';
      const path = `${session.user.id}/${Date.now()}-${crypto.randomUUID()}-${safeFileName(file.name || `visit.${extension}`)}`;
      const { error } = await supabase.storage.from(visitImageBucket).upload(path, file, {
        cacheControl: '31536000',
        upsert: false,
      });

      if (error) {
        setMessage(`사진 업로드 실패: ${error.message}. Supabase Storage SQL을 실행했는지 확인해주세요.`);
        break;
      }

      const { data } = supabase.storage.from(visitImageBucket).getPublicUrl(path);
      uploadedPhotos.push({ url: data.publicUrl, name: file.name, path });
    }

    if (uploadedPhotos.length) {
      setDraft((current) => ({
        ...current,
        photos: [...(current.photos || []), ...uploadedPhotos],
      }));
    }

    setUploadingPhoto(false);
    event.target.value = '';
  }

  function removeVisitPhoto(photoUrl) {
    setDraft((current) => ({
      ...current,
      photos: (current.photos || []).filter((photo) => photo.url !== photoUrl),
    }));
  }

  async function submit(event) {
    event.preventDefault();
    if (!draft.apartment_name.trim()) {
      setMessage('아파트 또는 단지명을 입력해주세요.');
      return;
    }

    setSaving(true);
    setMessage('');
    const result = await onSubmit(draft);
    if (!result.ok) setMessage(result.message);
    setSaving(false);
  }

  return (
    <section className="visit-editor-page">
      <div className="tip-editor-page-head">
        <div>
          <p className="section-kicker">Visit Editor</p>
          <h2>{draft.id ? '임장 노트 수정' : '임장 노트 작성'}</h2>
        </div>
        <button className="secondary-button" onClick={onClose} type="button">
          <X size={17} />
          목록으로
        </button>
      </div>

      <form className="visit-editor-form" onSubmit={submit}>
        <div className="visit-basic-grid">
          <label>
            단지명
            <input value={draft.apartment_name} onChange={(event) => updateField('apartment_name', event.target.value)} placeholder="예: 래미안 원베일리" />
          </label>
          <label>
            주소
            <input value={draft.address} onChange={(event) => updateField('address', event.target.value)} placeholder="예: 서울 서초구 반포동 ..." />
          </label>
          <label>
            네이버 지도 URL
            <input value={draft.map_url || ''} onChange={(event) => updateMapUrl(event.target.value)} placeholder="네이버 지도에서 장소를 검색한 뒤 주소창 URL 붙여넣기" />
          </label>
          <div className="coordinate-fields">
            <div className="coordinate-fields-head">
              <span>좌표</span>
              <button type="button" onClick={() => setShowCoordinateGuide(true)}>
                <CircleHelp size={14} />
                위도경도 찾는 방법
              </button>
            </div>
            <label>
              <input
                aria-label="위도"
                inputMode="decimal"
                value={draft.lat || ''}
                onChange={(event) => updateField('lat', event.target.value)}
                placeholder="위도 예: 37.573500"
              />
            </label>
            <label>
              <input
                aria-label="경도"
                inputMode="decimal"
                value={draft.lng || ''}
                onChange={(event) => updateField('lng', event.target.value)}
                placeholder="경도 예: 126.944613"
              />
            </label>
          </div>
          <label>
            방문일
            <VisitDatePicker value={draft.visit_date} onChange={(nextDate) => updateField('visit_date', nextDate)} />
          </label>
          <label>
            목적
            <VisitPurposeSelect value={draft.purpose} onChange={(nextPurpose) => updateField('purpose', nextPurpose)} />
          </label>
          <label>
            총점
            <StarRatingInput value={draft.score} onChange={(nextScore) => updateField('score', nextScore)} />
          </label>
        </div>

        <label className="visit-summary-input">
          한 줄 요약
          <input value={draft.summary} onChange={(event) => updateField('summary', event.target.value)} placeholder="예: 역 접근성은 좋지만 주차와 언덕이 아쉬움" />
        </label>

        <section className="visit-photo-editor">
          <div>
            <p className="section-kicker">Photos</p>
            <h3>임장 사진</h3>
            <span>현장에서 찍은 외관, 동선, 주차장, 주변 상권 사진을 같이 남겨두세요.</span>
          </div>
          <button type="button" className="secondary-button" onClick={() => visitPhotoRef.current?.click()} disabled={uploadingPhoto}>
            {uploadingPhoto ? <Loader2 className="spin" size={17} /> : <ImagePlus size={17} />}
            사진 추가
          </button>
          <input ref={visitPhotoRef} type="file" accept="image/*" multiple onChange={addVisitPhotos} hidden />
          {(draft.photos || []).length > 0 ? (
            <div className="visit-photo-grid">
              {draft.photos.map((photo) => (
                <figure key={photo.url}>
                  <img src={photo.url} alt={photo.name || '임장 사진'} />
                  <figcaption>
                    <span>{photo.name || '임장 사진'}</span>
                    <button type="button" onClick={() => removeVisitPhoto(photo.url)}>
                      <Trash2 size={14} />
                    </button>
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <div className="visit-photo-empty">
              <ImagePlus size={22} />
              <span>아직 첨부한 사진이 없습니다.</span>
            </div>
          )}
        </section>

        <div className="visit-section-stack">
          {visitSectionGroups.map((group) => (
            <section className="visit-form-section" key={group.key}>
              <div>
                <h3>{group.title}</h3>
                <p>{group.description}</p>
              </div>
              <div className="visit-field-grid">
                {group.fields.map(([fieldKey, label, placeholder]) => (
                  <label key={fieldKey}>
                    {label}
                    <textarea
                      value={draft.sections[group.key]?.[fieldKey] || ''}
                      onChange={(event) => updateSection(group.key, fieldKey, event.target.value)}
                      placeholder={placeholder}
                    />
                  </label>
                ))}
              </div>
            </section>
          ))}
        </div>

        {message && <p className="auth-message">{message}</p>}
        <div className="modal-actions">
          <button className="secondary-button" type="button" onClick={onClose}>취소</button>
          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? <Loader2 className="spin" size={17} /> : <Save size={17} />}
            저장
          </button>
        </div>
      </form>
      {showCoordinateGuide && <CoordinateGuideModal onClose={() => setShowCoordinateGuide(false)} />}
    </section>
  );
}

function CoordinateGuideModal({ onClose }) {
  return (
    <Modal title="위도경도 찾는 방법" size="coordinate-guide" onClose={onClose}>
      <div className="coordinate-guide">
        <div className="coordinate-guide-intro">
          <MapPin size={24} />
          <div>
            <strong>Google Maps에서 복사한 좌표를 그대로 붙여넣으면 됩니다.</strong>
            <p>복사한 값이 <code>37.573500, 126.944613</code> 형태라면 첫 번째 숫자는 위도, 두 번째 숫자는 경도입니다.</p>
          </div>
        </div>

        <div className="coordinate-guide-steps">
          <article>
            <span>1</span>
            <strong>원하는 지점 검색</strong>
            <p>Google Maps에서 아파트나 단지를 검색한 뒤, 지도에서 정확히 찍고 싶은 지점을 우클릭합니다.</p>
          </article>
          <article>
            <span>2</span>
            <strong>이 위치 공유 클릭</strong>
            <p>우클릭 메뉴에서 <code>이 위치 공유</code>를 누르면 공유 팝업이 열립니다.</p>
          </article>
          <article>
            <span>3</span>
            <strong>좌표 복사 후 입력</strong>
            <p>공유 팝업의 <code>37.573500, 126.944613</code> 같은 값을 복사해서 위도/경도 칸에 나눠 넣습니다.</p>
          </article>
        </div>

        <div className="coordinate-guide-preview">
          <div className="coordinate-map-mock">
            <div className="coordinate-menu-mock">
              <b>이 위치 공유</b>
              <span>여기를 출발지로 설정</span>
              <span>여기를 목적지로 설정</span>
              <span>주변검색</span>
              <span>거리 측정</span>
            </div>
          </div>
          <div className="coordinate-share-mock">
            <div className="coordinate-share-head">
              <strong>공유</strong>
              <X size={17} />
            </div>
            <div className="coordinate-value-demo">
              <MapPin size={32} />
              <div>
                <strong><mark>37.573500</mark>, <mark>126.944613</mark></strong>
                <span>첫 번째 숫자 = 위도, 두 번째 숫자 = 경도</span>
              </div>
            </div>
            <div className="coordinate-copy-demo">https://maps.app.goo.gl/...</div>
          </div>
        </div>

        <div className="coordinate-guide-example">
          <div>
            <span>위도</span>
            <strong>37.573500</strong>
          </div>
          <div>
            <span>경도</span>
            <strong>126.944613</strong>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function VisitDetailModal({ visit, onClose, onEdit, onDelete }) {
  const normalized = normalizeVisitRecord(visit);
  const [resolvedCoordinates, setResolvedCoordinates] = useState(null);
  const hasCoordinates = Number.isFinite(Number(normalized.lat)) && Number.isFinite(Number(normalized.lng));
  const displayCoordinates = hasCoordinates
    ? { lat: Number(normalized.lat), lng: Number(normalized.lng) }
    : resolvedCoordinates;
  const canShowMap = Boolean(
    displayCoordinates
      && Number.isFinite(Number(displayCoordinates.lat))
      && Number.isFinite(Number(displayCoordinates.lng)),
  );
  const mapQuery = encodeURIComponent(normalized.address || normalized.apartment_name);
  const naverMapUrl = normalized.map_url || `https://map.naver.com/p/search/${mapQuery}`;
  const osmUrl = canShowMap
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${Number(displayCoordinates.lng) - 0.006}%2C${Number(displayCoordinates.lat) - 0.004}%2C${Number(displayCoordinates.lng) + 0.006}%2C${Number(displayCoordinates.lat) + 0.004}&layer=mapnik&marker=${displayCoordinates.lat}%2C${displayCoordinates.lng}`
    : '';

  useEffect(() => {
    let cancelled = false;

    async function resolveCoordinates() {
      if (hasCoordinates) {
        setResolvedCoordinates(null);
        return;
      }

      const coordinates = await resolveVisitCoordinates(normalized);
      if (!cancelled) setResolvedCoordinates(coordinates);
    }

    resolveCoordinates();
    return () => {
      cancelled = true;
    };
  }, [hasCoordinates, normalized.map_url, normalized.address, normalized.apartment_name, normalized.lat, normalized.lng]);

  return (
    <Modal title="" size="tip-detail" onClose={onClose}>
      <div className="tip-detail-head visit-detail-head">
        <div>
          <p className="section-kicker">{normalized.visit_date} · {normalized.purpose}</p>
          <h2>{normalized.apartment_name}</h2>
          <span>{normalized.address || '주소 미입력'}</span>
        </div>
        <div className="tip-actions">
          <button className="secondary-button" onClick={onEdit}>
            <Edit3 size={16} />
            수정
          </button>
          <button className="danger-button" onClick={onDelete}>
            <Trash2 size={16} />
            삭제
          </button>
        </div>
      </div>

      <section className="visit-detail-layout">
        <aside className="visit-map-card">
          {canShowMap ? (
            <iframe title={`${normalized.apartment_name} 지도`} src={osmUrl} loading="lazy" />
          ) : (
            <div className="visit-map-placeholder">
              <MapPin size={36} />
              <strong>위치를 찾지 못했습니다</strong>
              <span>네이버 지도 URL에 좌표가 없으면 입력한 주소로 위치를 찾습니다. 주소를 조금 더 자세히 적어보세요.</span>
            </div>
          )}
          <a href={naverMapUrl} target="_blank" rel="noreferrer">
            네이버 지도에서 보기
            <ArrowUpRight size={15} />
          </a>
        </aside>

        <article className="visit-detail-content">
          <div className="visit-summary-card">
            <strong><StaticStarRating value={normalized.score} /> {normalized.score}/5</strong>
            <p>{normalized.summary || '한 줄 요약이 없습니다.'}</p>
          </div>
          {(normalized.photos || []).length > 0 && (
            <section className="visit-detail-section visit-photo-section">
              <h3>임장 사진</h3>
              <div className="visit-detail-photos">
                {normalized.photos.map((photo) => (
                  <a key={photo.url} href={photo.url} target="_blank" rel="noreferrer">
                    <img src={photo.url} alt={photo.name || '임장 사진'} />
                    <span>{photo.name || '사진 보기'}</span>
                  </a>
                ))}
              </div>
            </section>
          )}
          {visitSectionGroups.map((group) => (
            <section className="visit-detail-section" key={group.key}>
              <h3>{group.title}</h3>
              <div>
                {group.fields.map(([fieldKey, label]) => {
                  const value = normalized.sections[group.key]?.[fieldKey];
                  return (
                    <dl key={fieldKey}>
                      <dt>{label}</dt>
                      <dd>{value || '-'}</dd>
                    </dl>
                  );
                })}
              </div>
            </section>
          ))}
        </article>
      </section>
    </Modal>
  );
}

function FilterSelect({ label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const selectRef = useRef(null);
  const selected = options.find((option) => option.value === value) || options[0];

  useEffect(() => {
    if (!open) return undefined;

    function closeOnOutsideClick(event) {
      if (selectRef.current && !selectRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [open]);

  function selectOption(nextValue) {
    onChange(nextValue);
    setOpen(false);
  }

  return (
    <div className={`filter-select ${open ? 'open' : ''}`} ref={selectRef}>
      <button type="button" className="filter-select-trigger" onClick={() => setOpen((current) => !current)}>
        <span>{label}</span>
        <strong>{selected.label}</strong>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="filter-select-menu">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              className={option.value === value ? 'active' : ''}
              onClick={() => selectOption(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function LtvCalculator() {
  const [homePrice, setHomePrice] = useState(formatAmountInput(950000000));
  const [annualIncome, setAnnualIncome] = useState(formatAmountInput(95000000));
  const [customRate, setCustomRate] = useState('4.5');
  const [scenarioView, setScenarioView] = useState('grouped');
  const [methodFilter, setMethodFilter] = useState('all');
  const [termFilter, setTermFilter] = useState('all');
  const [stressFilter, setStressFilter] = useState('all');
  const [rateFilter, setRateFilter] = useState('all');
  const repaymentMethods = [
    { key: 'equal-payment', label: '원리금 균등', description: '매월 같은 원리금을 내는 방식' },
    { key: 'equal-principal', label: '원금 균등', description: '원금을 균등하게 갚아 초반 부담이 큰 방식' },
    { key: 'graduated', label: '체증식', description: '초기 상환액을 낮게 잡는 간편 추정' },
  ];
  const terms = [30, 40];
  const baseRates = [4, 4.5, 5];
  const numericHomePrice = parseWonInput(homePrice);
  const numericIncome = parseWonInput(annualIncome);
  const numericCustomRate = Number(customRate);
  const rates = [...new Set([...baseRates, ...(Number.isFinite(numericCustomRate) && numericCustomRate > 0 ? [numericCustomRate] : [])])]
    .sort((a, b) => a - b);
  const ltvLimit = Math.min(numericHomePrice * ltvRatio, ltvMaxLoan);
  const scenarios = rates.flatMap((rate) => terms.flatMap((years) => repaymentMethods.flatMap((method) => [false, true].map((stressApplied) => ({
    rate,
    years,
    method,
    stressApplied,
    result: calculateLoanLimit({
      homePrice: numericHomePrice,
      annualIncome: numericIncome,
      annualRate: rate,
      years,
      method: method.key,
      stressApplied,
    }),
  })))));
  const bestScenario = scenarios.reduce((best, scenario) => (
    !best || scenario.result.finalLimit > best.result.finalLimit ? scenario : best
  ), null);
  const filteredScenarios = scenarios
    .filter((scenario) => methodFilter === 'all' || scenario.method.key === methodFilter)
    .filter((scenario) => termFilter === 'all' || String(scenario.years) === termFilter)
    .filter((scenario) => stressFilter === 'all' || String(scenario.stressApplied) === stressFilter)
    .filter((scenario) => rateFilter === 'all' || String(scenario.rate) === rateFilter)
    .sort((a, b) => {
      if (scenarioView === 'price') return b.result.finalLimit - a.result.finalLimit;
      return a.rate - b.rate
        || a.years - b.years
        || a.method.label.localeCompare(b.method.label, 'ko-KR')
        || Number(a.stressApplied) - Number(b.stressApplied);
    });
  const filterOptions = {
    rates: [{ value: 'all', label: '전체' }, ...rates.map((rate) => ({ value: String(rate), label: `${rate}%` }))],
    terms: [{ value: 'all', label: '전체' }, ...terms.map((years) => ({ value: String(years), label: `${years}년` }))],
    methods: [{ value: 'all', label: '전체' }, ...repaymentMethods.map((method) => ({ value: method.key, label: method.label }))],
    stress: [
      { value: 'all', label: '전체' },
      { value: 'false', label: '미적용' },
      { value: 'true', label: '적용' },
    ],
  };

  function updateMoney(setter, value) {
    setter(formatAmountInput(value));
  }

  function resetFilters() {
    setScenarioView('grouped');
    setMethodFilter('all');
    setTermFilter('all');
    setStressFilter('all');
    setRateFilter('all');
  }

  return (
    <section className="ltv-page">
      <div className="ltv-hero">
        <div>
          <p className="section-kicker">Housing Loan Simulator</p>
          <h2>생애최초 주담대 한도 비교</h2>
          <p>
            수도권 생애최초 기준 LTV 70%, 최대 6억, DSR 40%를 기준으로 금리와 만기,
            상환방식, 스트레스 DSR 적용 여부를 한 번에 비교합니다.
          </p>
        </div>
        <div className="ltv-rule-grid">
          <div><strong>70%</strong><span>LTV</span></div>
          <div><strong>6억</strong><span>최대 한도</span></div>
          <div><strong>40%</strong><span>DSR</span></div>
          <div className="stress-rule-card"><strong>+1.5%</strong><span>스트레스 DSR</span></div>
        </div>
      </div>

      <div className="ltv-layout">
        <section className="ltv-controls">
          <div className="ltv-card-head">
            <Landmark size={22} />
            <div>
              <p className="section-kicker">Inputs</p>
              <h3>기본 조건</h3>
            </div>
          </div>
          <label>
            주택금액
            <span>
              <input value={homePrice} onChange={(event) => updateMoney(setHomePrice, event.target.value)} inputMode="numeric" />
              <small>원</small>
            </span>
          </label>
          <label>
            합산 연봉
            <span>
              <input value={annualIncome} onChange={(event) => updateMoney(setAnnualIncome, event.target.value)} inputMode="numeric" />
              <small>원</small>
            </span>
          </label>
          <label>
            직접 설정 금리
            <span>
              <input value={customRate} onChange={(event) => setCustomRate(event.target.value)} inputMode="decimal" />
              <small>%</small>
            </span>
          </label>
          <div className="ltv-note">
            체증식은 상품별 실제 산식이 다르기 때문에 초기 상환액을 낮게 잡은 간편 추정값입니다.
            실제 심사는 은행별 기준과 기존 대출에 따라 달라질 수 있습니다.
          </div>
        </section>

        <section className="ltv-results">
          <div className="ltv-summary-grid">
            <article className="ltv-summary-card strong">
              <Calculator size={21} />
              <span>최대 가능 한도</span>
              <strong><AnimatedWon value={bestScenario?.result.finalLimit || 0} /></strong>
              <small>{bestScenario ? `${bestScenario.method.label} · ${bestScenario.years}년 · ${bestScenario.rate}%` : '-'}</small>
            </article>
            <article className="ltv-summary-card">
              <Percent size={21} />
              <span>LTV 기준 한도</span>
              <strong><AnimatedWon value={ltvLimit} /></strong>
              <small>주택금액 70%, 최대 6억</small>
            </article>
            <article className="ltv-summary-card">
              <ReceiptText size={21} />
              <span>DSR 연간 한도</span>
              <strong><AnimatedWon value={numericIncome * dsrRatio} /></strong>
              <small>합산 연봉의 40%</small>
            </article>
          </div>

          <div className="scenario-toolbar">
            <div className="scenario-view-toggle" aria-label="보기 방식">
              <button
                className={scenarioView === 'grouped' ? 'active' : ''}
                onClick={() => setScenarioView('grouped')}
              >
                묶음 보기
                <span className="help-tooltip" aria-label="묶음 보기 설명">
                  <CircleHelp size={14} />
                  <span>금리, 만기, 상환방식, 스트레스 적용 여부 순서로 조건을 묶어서 보여줍니다.</span>
                </span>
              </button>
              <button
                className={scenarioView === 'price' ? 'active' : ''}
                onClick={() => setScenarioView('price')}
              >
                한도 높은순
                <span className="help-tooltip" aria-label="한도 높은순 설명">
                  <CircleHelp size={14} />
                  <span>최종 대출 한도가 큰 조건부터 정렬합니다.</span>
                </span>
              </button>
            </div>
            <div className="scenario-filters">
              <FilterSelect label="금리" value={rateFilter} options={filterOptions.rates} onChange={setRateFilter} />
              <FilterSelect label="만기" value={termFilter} options={filterOptions.terms} onChange={setTermFilter} />
              <FilterSelect label="상환" value={methodFilter} options={filterOptions.methods} onChange={setMethodFilter} />
              <FilterSelect label="DSR" value={stressFilter} options={filterOptions.stress} onChange={setStressFilter} />
              <button className="filter-reset" onClick={resetFilters}>초기화</button>
            </div>
          </div>

          <div className="scenario-table-wrap">
            <table className="scenario-table">
              <thead>
                <tr>
                  <th>금리</th>
                  <th>만기</th>
                  <th>상환방식</th>
                  <th>스트레스</th>
                  <th>최종 한도</th>
                  <th>월상환</th>
                  <th>필요 현금</th>
                  <th>
                    <span className="table-help">
                      제한
                      <span className="help-tooltip" aria-label="제한 설명">
                        <CircleHelp size={14} />
                        <span>LTV는 주택가격 대비 한도에 걸린 경우, DSR은 소득 대비 상환능력 한도에 걸린 경우입니다.</span>
                      </span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredScenarios.map(({ rate, years, method, stressApplied, result }) => (
                  <tr key={`${rate}-${years}-${method.key}-${stressApplied}`}>
                    <td>{rate}%</td>
                    <td>{years}년</td>
                    <td>
                      <strong>{method.label}</strong>
                      <span>{method.description}</span>
                    </td>
                    <td>
                      <i className={stressApplied ? 'stress-on' : 'stress-off'}>
                        {stressApplied ? `적용 ${result.dsrRate}%` : '미적용'}
                      </i>
                    </td>
                    <td><b>{formatCompactWon(result.finalLimit)}</b></td>
                    <td>
                      {formatCompactWon(result.realMonthlyPayment)}
                      <small>실제 DSR {result.realDsr.toFixed(1)}%</small>
                      <small>심사 DSR {result.stressDsr.toFixed(1)}%</small>
                      <small>DSR 월상환 {formatCompactWon(result.dsrMonthlyPayment)}</small>
                    </td>
                    <td>{formatCompactWon(result.neededCash)}</td>
                    <td>
                      <em
                        className={result.bottleneck === 'DSR' ? 'limit-dsr' : 'limit-ltv'}
                        title={result.bottleneck === 'DSR' ? '소득 대비 상환능력 한도에 걸린 조건입니다.' : '주택가격 대비 LTV 한도에 걸린 조건입니다.'}
                      >
                        {result.bottleneck}
                      </em>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </section>
  );
}

function MonthlyTrendChart({ snapshots, large = false }) {
  const [hover, setHover] = useState(null);
  const [isMobileChart, setIsMobileChart] = useState(false);

  useEffect(() => {
    function syncChartSize() {
      setIsMobileChart(window.matchMedia('(max-width: 760px)').matches);
    }

    syncChartSize();
    window.addEventListener('resize', syncChartSize);
    return () => window.removeEventListener('resize', syncChartSize);
  }, []);

  const data = snapshots
    .map((snapshot) => ({
      month: snapshot.month,
      combined: snapshotTotal(snapshot),
      inwoong: snapshotTotal(snapshot, '인웅'),
      woonjung: snapshotTotal(snapshot, '운정'),
    }))
    .sort((a, b) => a.month.localeCompare(b.month));

  const maxValue = Math.max(...data.flatMap((item) => [item.combined, item.inwoong, item.woonjung]), 1);
  const largeMobile = large && isMobileChart;
  const width = largeMobile ? 360 : large ? 760 : 320;
  const height = largeMobile ? 320 : large ? 340 : 178;
  const padding = largeMobile
    ? { top: 28, right: 16, bottom: 38, left: 64 }
    : large
      ? { top: 28, right: 24, bottom: 36, left: 74 }
      : { top: 18, right: 14, bottom: 30, left: 54 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const xStep = data.length > 1 ? plotWidth / (data.length - 1) : 0;
  const yTicks = [1, 0.75, 0.5, 0.25, 0];
  const series = [
    { key: 'combined', label: '합산' },
    { key: 'inwoong', label: '인웅' },
    { key: 'woonjung', label: '운정' },
  ];

  function point(item, index, key) {
    const x = padding.left + index * xStep;
    const y = padding.top + plotHeight - (item[key] / maxValue) * plotHeight;
    return { x, y };
  }

  function polyline(key) {
    return data.map((item, index) => {
      const { x, y } = point(item, index, key);
      return `${x},${y}`;
    }).join(' ');
  }

  if (!data.length) return <p className="empty">저장된 월이 생기면 추이가 표시됩니다.</p>;

  return (
    <div className={`trend-card ${large ? 'large' : ''}`} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="월별 자산 추이 차트">
        {yTicks.map((ratio) => {
          const y = padding.top + plotHeight * (1 - ratio);
          const value = maxValue * ratio;
          return (
            <g className="axis-row" key={ratio}>
              <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} />
              <text className="axis-label" x={padding.left - 8} y={y + 4}>{formatAxisAmount(value)}</text>
            </g>
          );
        })}
        {series.map(({ key }) => (
          <polyline key={key} className={`line ${key}`} points={polyline(key)} />
        ))}
        {data.map((item, index) => (
          <g key={item.month}>
            {series.map(({ key, label }) => {
              const { x, y } = point(item, index, key);
              return (
                <circle
                  key={key}
                  className={`dot ${key}`}
                  cx={x}
                  cy={y}
                  r={large ? 5 : 3.5}
                  onMouseEnter={() => setHover({ x, y, month: item.month, label, value: item[key] })}
                />
              );
            })}
            <text className="month-label" x={padding.left + index * xStep} y={height - 8}>{item.month.slice(5)}</text>
          </g>
        ))}
      </svg>
      {hover && (
        <div className="chart-tooltip" style={{ left: `${(hover.x / width) * 100}%`, top: `${(hover.y / height) * 100}%` }}>
          <span>{hover.month} · {hover.label}</span>
          <strong>{formatWon(hover.value)}</strong>
        </div>
      )}
      <div className="trend-legend">
        <span><i className="combined" />합산</span>
        <span><i className="inwoong" />인웅</span>
        <span><i className="woonjung" />운정</span>
      </div>
    </div>
  );
}

function ItemTrendChart({ snapshots, currentMonth }) {
  const [owner, setOwner] = useState(partners[0]);
  const [category, setCategory] = useState('');
  const [hover, setHover] = useState(null);
  const categories = useMemo(() => {
    const latestAmounts = new Map();
    snapshots.forEach((snapshot) => {
      (snapshot.rows || []).forEach((row) => {
        if (normalizeOwner(row.owner) === owner && String(row.category || '').trim()) {
          latestAmounts.set(String(row.category).trim(), normalizeAmount(row.amount));
        }
      });
    });
    return [...latestAmounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
      .map(([name]) => name);
  }, [owner, snapshots]);

  useEffect(() => {
    if (!categories.includes(category)) setCategory(categories[0] || '');
  }, [categories, category]);

  const data = useMemo(() => snapshots
    .map((snapshot) => {
      const matchingRows = (snapshot.rows || []).filter((row) => (
        normalizeOwner(row.owner) === owner
        && String(row.category || '').trim() === category
      ));
      if (!matchingRows.length) return { month: snapshot.month, value: null };
      return {
        month: snapshot.month,
        value: matchingRows.reduce((sum, row) => sum + normalizeAmount(row.amount), 0),
      };
    })
    .sort((a, b) => a.month.localeCompare(b.month)), [category, owner, snapshots]);
  const recordedData = data.filter((item) => item.value !== null);
  const values = recordedData.map((item) => item.value);
  const minimum = values.length ? Math.min(...values) : 0;
  const maximum = values.length ? Math.max(...values) : 1;
  const spread = Math.max(maximum - minimum, maximum * 0.04, 1);
  const yMin = Math.max(0, minimum - spread * 0.2);
  const yMax = maximum + spread * 0.2;
  const width = 320;
  const height = 176;
  const padding = { top: 18, right: 12, bottom: 30, left: 58 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const xStep = data.length > 1 ? plotWidth / (data.length - 1) : 0;
  const latest = recordedData.at(-1);
  const previous = recordedData.at(-2);
  const latestDelta = latest && previous ? latest.value - previous.value : null;

  function point(item) {
    const index = data.findIndex((entry) => entry.month === item.month);
    const ratio = (item.value - yMin) / Math.max(yMax - yMin, 1);
    return {
      x: padding.left + index * xStep,
      y: padding.top + plotHeight - ratio * plotHeight,
    };
  }

  const points = recordedData.map((item) => {
    const { x, y } = point(item);
    return `${x},${y}`;
  }).join(' ');

  return (
    <section className="item-trend-section" aria-label="항목별 자산 추이">
      <div className="item-trend-head">
        <div>
          <p className="section-kicker"><History size={14} /> Item Trend</p>
          <h3>항목별 추이</h3>
        </div>
        {latest && (
          <div className="item-trend-latest">
            <strong>{formatWon(latest.value)}</strong>
            {latestDelta !== null && (
              <span className={latestDelta > 0 ? 'up' : latestDelta < 0 ? 'down' : 'flat'}>
                {latestDelta === 0 ? '변동 없음' : formatSignedWon(latestDelta)}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="item-trend-controls">
        <div className="item-trend-control-group">
          <span className="item-trend-control-label">소유자</span>
          <ToggleButtonGroup
            className="owner-mui-toggle"
            value={owner}
            exclusive
            onChange={(_event, nextOwner) => nextOwner && setOwner(nextOwner)}
            aria-label="소유자 선택"
          >
          {partners.map((partner) => (
            <ToggleButton
              key={partner}
              value={partner}
              aria-label={`${partner} 자산 보기`}
              disableRipple
            >
              <span>{partner}</span>
            </ToggleButton>
          ))}
          </ToggleButtonGroup>
        </div>

        <div className="item-trend-control-group item-control-category">
          <span className="item-trend-control-label">추적 항목</span>
          <Select.Root value={category} onValueChange={setCategory}>
            <Select.Trigger className="asset-select-trigger" aria-label="자산 항목">
              <Select.Value placeholder="항목을 선택하세요" />
              <Select.Icon className="asset-select-chevron"><ChevronDown size={16} /></Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Content className="asset-select-content" position="popper" sideOffset={7} align="end">
                <Select.Viewport className="asset-select-viewport">
                  <Select.Group>
                    <Select.Label className="asset-select-label">{owner}의 자산 항목</Select.Label>
                    {categories.map((name) => (
                      <Select.Item className="asset-select-item" key={name} value={name}>
                        <Select.ItemText>{name}</Select.ItemText>
                        <Select.ItemIndicator className="asset-select-check"><Check size={15} /></Select.ItemIndicator>
                      </Select.Item>
                    ))}
                  </Select.Group>
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </div>
      </div>

      {!category || !recordedData.length ? (
        <p className="empty item-trend-empty">저장된 항목이 생기면 월별 흐름을 보여드려요.</p>
      ) : (
        <div className="item-trend-chart" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${owner} ${category} 월별 추이`}>
            {[0, 0.5, 1].map((ratio) => {
              const y = padding.top + plotHeight * (1 - ratio);
              return (
                <g key={ratio}>
                  <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} />
                  <text className="axis-label" x={padding.left - 8} y={y + 4}>
                    {formatAxisAmount(yMin + (yMax - yMin) * ratio)}
                  </text>
                </g>
              );
            })}
            <polyline className="item-trend-line" points={points} />
            {recordedData.map((item) => {
              const { x, y } = point(item);
              return (
                <circle
                  key={item.month}
                  className={`item-trend-dot ${item.month === currentMonth ? 'current' : ''}`}
                  cx={x}
                  cy={y}
                  r={item.month === currentMonth ? 4.5 : 3.5}
                  onMouseEnter={() => setHover({ ...item, x, y })}
                />
              );
            })}
            {data.map((item, index) => (
              <text className="month-label" key={item.month} x={padding.left + index * xStep} y={height - 8}>
                {item.month.slice(5)}
              </text>
            ))}
          </svg>
          {hover && (
            <div className="chart-tooltip" style={{ left: `${(hover.x / width) * 100}%`, top: `${(hover.y / height) * 100}%` }}>
              <span>{hover.month} · {category}</span>
              <strong>{formatWon(hover.value)}</strong>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function CategoryBar({ category, amount, maxAmount, total, showPercent = false }) {
  const percent = total ? (amount / total) * 100 : 0;
  return (
    <div className="bar-row">
      <div className="bar-meta">
        <span>{category}</span>
        <strong>{formatWon(amount)}{showPercent ? ` · ${percent.toFixed(1)}%` : ''}</strong>
      </div>
      <div className="bar-track">
        <div style={{ width: `${Math.max(6, (amount / maxAmount) * 100)}%` }} />
      </div>
    </div>
  );
}

function Modal({ title, children, onClose, size = 'normal' }) {
  return createPortal(
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className={`modal-panel ${size}`} role="dialog" aria-modal="true" aria-label={title} onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose} title="닫기">
            <X size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>,
    document.body
  );
}

function CelebrationModal({ data, onClose }) {
  const isGrowth = data.growth > 0;

  return (
    <Modal title={`${data.month} 저장 완료`} size="celebration" onClose={onClose}>
      <div className={`celebration-card ${isGrowth ? 'growth' : 'encourage'}`}>
        {isGrowth ? <ConfettiBurst /> : <ClappingHands />}
        <p className="celebration-kicker">
          {isGrowth ? '전월보다 자산이 늘었어요.' : '이번 달 기록도 잘 남겼어요.'}
        </p>
        <h3>{isGrowth ? '좋은 흐름입니다.' : '괜찮아요. 다음 달에 더 힘내봐요.'}</h3>
        <div className="celebration-total">
          <span>현재 합산 자산</span>
          <strong><AnimatedWon value={data.total} /></strong>
        </div>
        <div className="celebration-delta">
          <span>{data.previousMonth ? `${data.previousMonth} 대비` : '전월 대비'}</span>
          <strong className={isGrowth ? 'up' : 'down'}>{formatWon(data.growth)}</strong>
        </div>
        <button className="primary-button" onClick={onClose}>확인</button>
      </div>
    </Modal>
  );
}

function ConfettiBurst() {
  const pieces = [
    [-86, -52], [-72, -18], [-58, 20], [-44, -74], [-28, -38], [-18, 16],
    [-6, -62], [10, -24], [22, 28], [36, -82], [48, -42], [62, 12],
    [78, -56], [88, -8], [-96, 8], [-70, -86], [-36, 44], [4, -94],
    [30, 54], [66, -88], [96, 24], [-12, 58], [52, 42], [84, -36],
  ];

  return (
    <div className="confetti-burst" aria-hidden="true">
      {pieces.map(([x, y], index) => (
        <i key={index} style={{ '--i': index, '--x': `${x}px`, '--y': `${y}px`, '--r': `${index * 29}deg` }} />
      ))}
    </div>
  );
}

function ClappingHands() {
  return (
    <div className="encourage-badge" aria-hidden="true">
      <span className="encourage-ring" />
      <span className="encourage-ring second" />
      <strong>👏</strong>
      <i />
      <i />
      <i />
    </div>
  );
}

function DeleteSnapshotModal({ month, onClose, onConfirm }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    const result = await onConfirm({ email, password });
    if (!result.ok) {
      setMessage(result.message || '삭제에 실패했습니다.');
    }
    setLoading(false);
  }

  return (
    <Modal title={`${month} 기록 삭제`} onClose={onClose}>
      <form className="delete-confirm-form" onSubmit={submit}>
        <div className="delete-warning">
          <Trash2 size={22} />
          <div>
            <strong>{Number(month.slice(5))}월의 자산 기록을 완전히 삭제합니다.</strong>
            <p>삭제하려면 인웅 또는 운정 계정의 이메일과 비밀번호를 입력하세요.</p>
          </div>
        </div>
        <label>
          이메일
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
        </label>
        <label>
          비밀번호
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="비밀번호" required />
        </label>
        {message && <p className="auth-message">{message}</p>}
        <div className="modal-actions">
          <button className="secondary-button" type="button" onClick={onClose}>취소</button>
          <button className="danger-button solid" type="submit" disabled={loading}>
            {loading ? <Loader2 className="spin" size={17} /> : <Trash2 size={17} />}
            삭제
          </button>
        </div>
      </form>
    </Modal>
  );
}

function UnsavedChangesModal({ month, onClose, onDiscard }) {
  return (
    <Modal title="저장하지 않은 변경사항" onClose={onClose}>
      <div className="unsaved-changes-content">
        <div className="unsaved-changes-icon"><Save size={24} /></div>
        <div>
          <strong>{month}에 아직 저장하지 않은 내용이 있습니다.</strong>
          <p>작성 내용은 임시 저장되어 있습니다. 지금 이동하면 이번 편집 내용은 버리고 저장된 기록으로 돌아갑니다.</p>
        </div>
      </div>
      <div className="modal-actions">
        <button className="secondary-button" type="button" onClick={onClose}>계속 편집</button>
        <button className="danger-button solid" type="button" onClick={onDiscard}>변경 버리고 이동</button>
      </div>
    </Modal>
  );
}

function AssetDelta({ currentAmount, previousAmount, comparisonMonth }) {
  if (!comparisonMonth) return <span className="asset-delta flat">비교 기록 없음</span>;
  if (previousAmount === null) return <span className="asset-delta new">신규 항목</span>;

  const difference = currentAmount - previousAmount;
  if (difference === 0) return <span className="asset-delta flat">변동 없음</span>;

  const isUp = difference > 0;
  return (
    <span
      className={`asset-delta ${isUp ? 'up' : 'down'}`}
      title={`${comparisonMonth} 대비 ${formatSignedWon(difference)}`}
    >
      {isUp ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
      {formatSignedWon(difference)}
    </span>
  );
}

function AssetColumn({ owner, rows, previousRows, comparisonMonth, onUpdate, onRemove, onAdd }) {
  const ownerTotal = rows.reduce((sum, row) => sum + normalizeAmount(row.amount), 0);

  return (
    <section className="asset-column">
      <div className="column-head">
        <div>
          <h3>{owner}</h3>
          <p>{formatWon(ownerTotal)}</p>
        </div>
        <button className="icon-button" onClick={onAdd} title={`${owner} 항목 추가`}>
          <Plus size={18} />
        </button>
      </div>

      <div className="asset-rows">
        {rows.map((row) => {
          const currentAmount = normalizeAmount(row.amount);
          const previousAmount = findPreviousAssetAmount(row, previousRows);

          return (
            <div className="asset-row" key={row.id}>
              <input className="category-input" value={row.category} onChange={(event) => onUpdate(row.id, 'category', event.target.value)} aria-label="항목명" />
              <div className="amount-field">
                <input
                  className="amount-input"
                  inputMode="numeric"
                  value={formatAmountInput(row.amount)}
                  onChange={(event) => onUpdate(row.id, 'amount', event.target.value)}
                  placeholder="0"
                  aria-label="금액"
                />
                <AssetDelta
                  currentAmount={currentAmount}
                  previousAmount={previousAmount}
                  comparisonMonth={comparisonMonth}
                />
              </div>
              <input className="memo-input" value={row.memo} onChange={(event) => onUpdate(row.id, 'memo', event.target.value)} placeholder="메모" aria-label="메모" />
              <button className="delete-button" onClick={() => onRemove(row.id)} title="삭제">
                <Trash2 size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

createRoot(document.getElementById('root')).render(<App />);
