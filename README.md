# Couple Asset Dashboard

월별 자산 공유를 깔끔하게 기록하기 위한 React 대시보드입니다.

## 주요 기능

- 자산을 항목별로 입력
- CMA, ISA, 주택청약, 청년도약계좌, 해외주식, 연금저축펀드, 전세금, 코인, 현금자산 기본 항목 제공
- 원하는 자산 항목 직접 추가
- 현재 합산 자산, 개인별 합산, 전월 대비 증가액 자동 계산
- 월별 기록 목록과 항목별 비중 차트
- Supabase 연결 전에는 브라우저 localStorage에 임시 저장
- Supabase 연결 후 `asset_snapshots` 테이블에 월별 스냅샷 저장

## 실행

```bash
nvm use 22.17.0
npm install
npm run dev -- --port 5173
```

브라우저에서 `http://127.0.0.1:5173/index.html`을 열면 됩니다.

## Supabase 연결

1. Supabase 프로젝트를 만들고 SQL Editor에서 `supabase.sql` 내용을 실행합니다.
2. `.env.example`을 참고해서 `.env` 파일을 만듭니다.
3. 아래 값을 채웁니다.

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

4. 개발 서버를 재시작합니다.

현재 SQL은 빠르게 혼자 쓰기 위한 anon 접근 정책입니다. 실제 배포나 민감한 자산 데이터 저장 전에는 Supabase Auth를 붙이고 사용자별 Row Level Security로 잠그는 구성이 좋습니다.

## 내 집 예산 · 축의 명단 저장

편집 중인 내용은 현재 브라우저에 임시 저장됩니다. 두 사람이 각각 로그인해 같은 예산과 명단을 사용하려면 Supabase SQL Editor에서 `supabase/share-planning.sql`의 `inwoong_email`, `woonjung_email`을 두 기존 로그인 이메일로 바꿔 실행합니다. 기존에 계정에 저장한 명단은 합쳐지고, 서로 다른 예산 금액은 입력 칸에서 확인할 수 있습니다. 각 기기에만 저장된 임시본은 **기존 임시본 가져오기**로 누락된 항목을 추가한 후 **공유 저장**을 누릅니다.

내 집 예산은 최신 저장 자산, 제외할 자산, 사용 예정 대출, 비용과 비상금을 반영합니다. 축의금은 결혼·신혼여행 비용에만 충당하고 남는 금액은 별도 비상금으로 분리하므로 집값 예산에 더하지 않습니다. 축의금은 명단에 기록한 받은 금액을 우선 사용하고, 아직 받은 금액을 입력하지 않은 사람은 예상액을 사용합니다. 명단 외 예상액을 추가하거나 자산에 이미 들어간 받은 금액을 제외할 수 있습니다.

결혼 가계부는 **예산 설정**에서 입력한 예식장·스드메·기타 결혼비 계획액에 설정한 축의금 사용액만 더합니다. 축의명단 합계는 참고용이고, 내 집 예산과 신혼여행 금액은 불러오지 않습니다. 가계부의 예산과 지출, 축의 명단은 변경을 확정하면 자동으로 공유 기록에 저장되며 내 집 예산과 서로의 저장 내용에 영향을 주지 않습니다. 기존 공유 설정에는 추가 SQL이 필요하지 않습니다.

자금 계획의 인웅·운정 주택구입용 퇴직금과 추가 주택구입 자금은 집값에 쓸 자기자금에 합산합니다. 현재 자산 현황에 이미 들어간 금액을 중복 입력하지 않습니다.

## GitHub Pages 배포

`.github/workflows/deploy.yml`이 포함되어 있습니다. GitHub 레포에 `main` 브랜치로 푸시하면 자동으로 빌드하고 GitHub Pages에 배포합니다.

GitHub 레포 Settings에서 Pages Source가 `GitHub Actions`로 설정되어 있어야 합니다. 이 프로젝트는 `.env.production`에 Supabase 공개 클라이언트 값을 포함해 배포 시 바로 연결됩니다.
