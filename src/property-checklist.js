export const checklistStates = {
  todo: '미확인', done: '확인 완료', followup: '추가 확인', na: '해당 없음',
};

export const checklistGroups = [
  { id: 'visit', title: '집 안에서 확인', items: [
    ['light', '채광·조망·소음', '직접 본 시간대의 채광, 창문 개폐에 따른 소음, 맞은편 동과의 거리'],
    ['leaks', '누수·결로·곰팡이', '천장, 창틀, 베란다와 욕실 흔적 및 수리 이력'],
    ['water', '수압·온수·배수', '주방과 욕실 수압, 온수 작동, 배수 및 악취'],
    ['facilities', '난방·전기·창호', '보일러·난방 방식, 차단기, 창호 상태와 교체 필요 여부'],
    ['repairs', '수리비·남길 품목', '입주 전 필요한 공사, 예상 비용, 빌트인·가전 포함 여부'],
  ] },
  { id: 'complex', title: '단지와 생활권', items: [
    ['parking', '주차·승강기·동선', '주차 여유와 이중주차, 지하주차장 연결 및 승강기 상태'],
    ['commute', '출퇴근·생활 동선', '역이나 정류장까지 걸리는 시간, 경사, 주변 편의시설'],
    ['maintenance', '관리비·공용부 수선', '최근 관리비 고지서, 관리비·공과금 미납, 특별부담금과 장기수선충당금 정산'],
  ] },
  { id: 'money', title: '가격과 자금', items: [
    ['comparables', '최근 실거래 비교', '같은 단지·전용면적에서 층, 거래 시점, 거래 해제 여부를 구분해 비교'],
    ['asking', '호가와 협상 조건', '매도 희망가, 입주 가능일, 가격 협상 조건'],
    ['costs', '매매가 외 부대비용', '취득 관련 세금, 중개보수, 등기비, 수리·이사비를 포함한 필요 자금'],
    ['mortgage', '대출 가능액과 잔금 일정', '은행에 대상 주택으로 사전 확인한 한도, 실행 조건, 잔금일까지 준비할 현금'],
    ['existing-deposit', '기존 전세보증금 반환', '내 전세보증금 반환일과 잔금일을 대조하고 조기퇴거 조건·비용, 일정 불일치 시 대안 확인'],
    ['purchase-ownership', '매수인 명의와 지분', '단독·공동명의, 지분, 허가 신청인과 대출 명의를 관계 기관과 확인'],
  ] },
  { id: 'documents', title: '서류와 권리관계', critical: true, items: [
    ['property-id', '주소·동·호수·면적 일치', '등기사항증명서와 집합건축물대장 표제부·전유부를 대조하고 위반건축물 표시 확인'],
    ['owner', '소유자와 서명 권한', '등기상 소유자 확인. 공동소유·대리·신탁이면 권한과 추가 서류 확인'],
    ['rights', '근저당·압류 등 권리', '말소사항 포함 최신 등기의 표제부·갑구·을구에서 근저당, 압류·가압류·가처분 확인'],
    ['mortgage-release', '매도인 대출잔액과 말소', '근저당이 있으면 매도인 협조로 금융기관 대출잔액을 확인하고 상환·말소 일정과 증빙 확인'],
    ['tenant', '거주자·임차인·인도 일정', '점유자와 임대차 여부, 보증금 반환 주체, 퇴거·인도 날짜 확인'],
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
