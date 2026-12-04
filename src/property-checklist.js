export const checklistStates = {
  todo: '미확인', done: '확인 완료', followup: '추가 확인', na: '해당 없음',
};

export const checklistGroups = [
  { id: 'complex', title: '아파트 단지 및 주변 환경', items: [
    ['walk-to-station', '역까지 직접 걸어보기', '동 출입구에서 역 입구까지 실제 시간, 신호 대기, 오르막·계단 확인'],
    ['commute-bus', '광화문·서대문 출퇴근 버스', '정류장 위치, 목적지 방향, 도보 시간과 출퇴근 시간대 배차 확인'],
    ['traffic-noise', '철도·도로 소음', '단지 출입구와 해당 동 주변에서 철도·대로 소음이 얼마나 들리는지 확인'],
    ['garage-access', '지하주차장과 동 연결', '지하주차장에서 해당 동까지 실내로 이동할 수 있는지 확인'],
    ['parking-capacity', '세대당 주차 공간과 이중주차', '세대당 주차 대수, 저녁 주차 여유, 이중주차 여부 확인'],
    ['elevator', '엘리베이터 상태와 대기시간', '해당 동의 승강기 대수·상태와 실제 대기시간 확인'],
    ['recycling', '분리수거장 위치와 청결', '동에서 분리수거장까지의 거리, 냄새와 관리 상태 확인'],
    ['stroller-access', '단지 경사와 유모차 동선', '정문·주차장·동 출입구 사이 경사와 턱, 돌아가는 경로 확인'],
    ['neighborhood-services', '마트·병원·어린이집·초등학교', '각 시설까지 걸리는 시간과 큰길을 건너는지 확인'],
    ['common-repairs', '공용배관과 장기수선공사 이력', '공용배관 교체 시기, 주요 공사 완료·예정 내역과 특별부담금 확인'],
  ] },
  { id: 'visit', title: '집 내부 상태', items: [
    ['room-sunlight', '거실·안방 방향과 실제 채광', '각 방의 방향과 방문 시간대에 햇빛이 어디까지 들어오는지 확인'],
    ['obstructed-view', '앞 동에 가리는 조망과 일조', '거실과 안방에서 보이는 앞 동의 위치·거리와 그림자 확인'],
    ['window-noise', '창문을 열고 닫았을 때 소음', '같은 자리에서 창문을 열었을 때와 닫았을 때 들리는 소음 비교'],
    ['window-replacement', '샷시 교체 범위와 시공 연도', '외창·내창 중 어디를 교체했는지, 시공 시기와 개폐 상태 확인'],
    ['condensation', '외벽 쪽 곰팡이와 결로', '외벽 쪽 벽지, 모서리, 가구 뒤의 곰팡이·결로 흔적 확인'],
    ['leak-marks', '천장·창틀 주변 누수', '얼룩, 들뜸, 덧칠 흔적과 수리 이력 확인'],
    ['tap-pressure', '싱크대·세면대·샤워기 수압', '각 수전을 틀고 물줄기와 압력 차이 확인'],
    ['bath-drainage', '화장실 배수와 변기 물내림', '바닥에 물이 고이는지, 배수구와 변기 물내림이 원활한지 확인'],
    ['hot-water-rust', '온수 공급과 녹물', '온수가 나오기까지 걸리는 시간과 처음 틀었을 때 물 색 확인'],
    ['heating-system', '보일러·난방설비 상태', '난방 방식, 설비 연식, 작동 상태와 점검 이력 확인'],
    ['plumbing-odors', '싱크대 하부·화장실 악취', '싱크대 하부장과 화장실 배수구 주변의 냄새 확인'],
    ['extension-work', '확장 공사 여부와 관련 서류', '확장한 위치, 시공 이력과 신고·허가 등 확인 가능한 서류를 중개사에게 요청'],
    ['electrical', '전기 콘센트와 분전반', '콘센트 배치·작동 상태와 분전반 차단기 표기 확인'],
    ['appliance-space', '냉장고·세탁기·건조기 설치 공간', '설치 공간 실측, 급배수·전원 위치와 가전 반입 동선 확인'],
    ['neighbor-noise', '위층·옆집 소음 이력', '방문 중 들리는 소음과 기존 민원·반복 소음 이력을 중개사에게 확인'],
  ] },
  { id: 'broker', title: '부동산 중개사 확인 사항', items: [
    ['selling-reason', '매도 사유', '중개사가 확인한 매도 사유와 매도 일정이 급한지 확인'],
    ['listing-history', '매물 최초 등록일과 호가 변경', '최초 등록일, 지금까지의 호가 변경 날짜와 금액 확인'],
    ['comparables', '같은 평형의 최근 실거래가', '같은 단지·전용면적에서 층, 거래 시점, 거래 해제 여부를 구분해 비교'],
    ['competing-listings', '동일 단지 내 경쟁 매물', '비슷한 면적의 현재 매물 가격, 층, 상태와 입주일 비교'],
    ['seller-closing-date', '매도인 희망 잔금일', '잔금 희망일, 조정 가능한 범위와 입주 가능일 확인'],
    ['tenant', '소유자 실거주·임차인 거주 여부', '점유자, 보증금 반환 주체, 퇴거·인도 날짜 확인'],
    ['seasonal-fees', '최근 여름·겨울 관리비', '여름·겨울 실제 고지서 비교, 관리비·공과금 미납과 장기수선충당금 정산 확인'],
    ['negotiation-range', '매매가격 협상 가능 범위', '현 호가에서 조정 가능한 범위와 가격 조정에 영향을 주는 잔금 등 조건 확인'],
    ['renewal-status', '재건축·리모델링 실제 진행 단계', '추진 여부와 현재 단계, 이를 뒷받침하는 공지나 자료 확인'],
    ['renovation-history', '인테리어와 주요 설비 교체 이력', '시공·교체 시기와 범위, 영수증·보증서 등 확인 가능한 자료 요청'],
  ] },
  { id: 'money', title: '가격과 자금', items: [
    ['costs', '매매가 외 부대비용', '취득 관련 세금, 중개보수, 등기비, 수리·이사비를 포함한 필요 자금'],
    ['repairs', '수리비·남길 품목', '입주 전 필요한 공사, 예상 비용, 빌트인·가전 포함 여부'],
    ['mortgage', '대출 가능액과 잔금 일정', '은행에 대상 주택으로 사전 확인한 한도, 실행 조건, 잔금일까지 준비할 현금'],
    ['existing-deposit', '기존 전세보증금 반환', '내 전세보증금 반환일과 잔금일을 대조하고 조기퇴거 조건·비용, 일정 불일치 시 대안 확인'],
    ['purchase-ownership', '매수인 명의와 지분', '단독·공동명의, 지분, 허가 신청인과 대출 명의를 관계 기관과 확인'],
  ] },
  { id: 'documents', title: '서류와 권리관계', critical: true, items: [
    ['property-id', '주소·동·호수·면적 일치', '등기사항증명서와 집합건축물대장 표제부·전유부를 대조하고 위반건축물 표시 확인'],
    ['owner', '소유자와 서명 권한', '등기상 소유자 확인. 공동소유·대리·신탁이면 권한과 추가 서류 확인'],
    ['rights', '근저당·압류 등 권리', '말소사항 포함 최신 등기의 표제부·갑구·을구에서 근저당, 압류·가압류·가처분 확인'],
    ['mortgage-release', '매도인 대출잔액과 말소', '근저당이 있으면 매도인 협조로 금융기관 대출잔액을 확인하고 상환·말소 일정과 증빙 확인'],
    ['registered-households', '전입세대확인서', '열람·발급 요건을 확인하고, 약정 전 직접 발급이 어렵다면 매도인에게 확인 협조 요청'],
    ['tax-certificates', '매도인 국세·지방세 납세증명서', '중개사를 통해 매도인 협조를 요청하고 발급일·확인 가능 범위를 점검'],
    ['restrictions', '거래허가·이용 제한', '해당 주소의 허가 대상 여부와 신청 일정, 실거주·입주 기한을 관할 지자체에 확인'],
    ['broker', '중개사와 확인·설명 자료', '중개사무소 등록 여부, 중개보수와 부가세 포함 여부, 확인·설명서 근거자료 확인'],
    ['broker-guarantee', '중개사 공제증서 등 보장 자료', '공제·보증보험·공탁 여부와 보장기간을 확인하고 본계약 때 증서 교부 확인'],
  ] },
  { id: 'agreement', title: '서명·송금 전', critical: true, items: [
    ['terms', '약정 초안과 지급 일정', '매매가, 지급 금액·날짜, 본계약·잔금·인도 일정이 합의 내용과 일치'],
    ['deposit', '먼저 보내는 돈의 성격', '약정금·가계약금이 어디에 충당되는지, 본계약 불발 시 반환·해제 조건을 서면으로 확인'],
    ['conditions', '특약으로 확인할 조건', '대출이나 허가 관련 불발, 권리 말소, 하자 수리, 퇴거·인도 책임을 필요한 경우 명시'],
    ['loan-condition', '최소 필요 대출과 미달 시 조건', '확보해야 할 최소 대출액과 미달·불승인 시 해제 및 약정금 반환 조건을 협의'],
    ['permit-condition', '거래허가 불허 시 조건', '허가 불허나 일정 지연 시 후속 절차와 약정금 반환 여부·기한을 협의'],
    ['changes-before-transfer', '소유권 이전 전 권리 변동', '새 담보권·임대차를 제한하는 조건과 권리 변동 시 처리, 잔금 전 재확인 일정 협의'],
    ['payment', '송금 직전 등기와 수취인 재확인', '송금 전에 권리 변동, 계좌 명의, 대금 수령 권한과 증빙을 다시 확인'],
    ['signed-copy', '최종 약정서와 특약 사본', '구두 합의를 서면에 옮겼는지 확인하고, 최종 서명본과 송금 증빙을 보관'],
  ] },
];

const legacyChecklistItems = [
  ['light', '채광·조망·소음', '직접 본 시간대의 채광, 창문 개폐에 따른 소음, 맞은편 동과의 거리'],
  ['leaks', '누수·결로·곰팡이', '천장, 창틀, 베란다와 욕실 흔적 및 수리 이력'],
  ['water', '수압·온수·배수', '주방과 욕실 수압, 온수 작동, 배수 및 악취'],
  ['facilities', '난방·전기·창호', '보일러·난방 방식, 차단기, 창호 상태와 교체 필요 여부'],
  ['parking', '주차·승강기·동선', '주차 여유와 이중주차, 지하주차장 연결 및 승강기 상태'],
  ['commute', '출퇴근·생활 동선', '역이나 정류장까지 걸리는 시간, 경사, 주변 편의시설'],
  ['maintenance', '관리비·공용부 수선', '최근 관리비 고지서, 관리비·공과금 미납, 특별부담금과 장기수선충당금 정산'],
  ['asking', '호가와 협상 조건', '매도 희망가, 입주 가능일, 가격 협상 조건'],
];

export function savedLegacyChecklistItems(entries) {
  return legacyChecklistItems.filter(([id]) => {
    const entry = entries?.[id];
    return entry?.note || (entry?.status && entry.status !== 'todo' && Object.hasOwn(checklistStates, entry.status));
  });
}

export const checklistSources = [
  ['공인중개사법 제25조', 'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1032085021'],
  ['인터넷등기소', 'https://www.iros.go.kr/'],
  ['국토교통부 실거래가', 'https://rt.molit.go.kr/pt/gis/gis.do?mobileat=&srhthingsecd=a'],
  ['정부24 토지이용계획', 'https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=15000000013'],
  ['정부24 전입세대확인서', 'https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=13100000305'],
  ['중개사 손해배상 보장', 'https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1026294473'],
];

export function checklistProgress(entries, groups = checklistGroups) {
  const counts = { total: 0, done: 0, na: 0, followup: 0 };
  for (const group of groups) {
    for (const [id] of group.items) {
      const status = entries?.[id]?.status;
      counts.total += 1;
      if (status === 'done' || status === 'na' || status === 'followup') counts[status] += 1;
    }
  }
  return { ...counts, resolved: counts.done + counts.na };
}
