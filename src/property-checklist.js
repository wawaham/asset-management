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
    ['maintenance', '관리비·공용부 수선', '최근 관리비 내역, 공용부 수선 계획, 관리비 미납 여부'],
  ] },
  { id: 'money', title: '가격과 자금', items: [
    ['comparables', '최근 실거래 비교', '같은 단지·전용면적에서 층, 거래 시점, 거래 해제 여부를 구분해 비교'],
    ['asking', '호가와 협상 조건', '매도 희망가, 입주 가능일, 가격 협상 조건'],
    ['costs', '매매가 외 부대비용', '취득 관련 세금, 중개보수, 등기비, 수리·이사비를 포함한 필요 자금'],
    ['mortgage', '대출 가능액과 잔금 일정', '은행에 대상 주택으로 사전 확인한 한도, 실행 조건, 잔금일까지 준비할 현금'],
  ] },
  { id: 'documents', title: '서류와 권리관계', critical: true, items: [
    ['property-id', '주소·동·호수·면적 일치', '광고와 약정 초안의 물건 표시를 등기사항증명서·건축물대장과 대조'],
    ['owner', '소유자와 서명 권한', '등기상 소유자 확인. 공동소유·대리·신탁이면 권한과 추가 서류 확인'],
    ['rights', '근저당·압류 등 권리', '최신 등기에서 권리를 확인하고, 말소가 필요하다면 일정과 절차를 서면으로 확인'],
    ['tenant', '거주자·임차인·인도 일정', '점유자와 임대차 여부, 보증금 반환 주체, 퇴거·인도 날짜 확인'],
    ['restrictions', '거래허가·이용 제한', '관할 지자체 또는 공식 자료로 해당 주소의 허가 대상 여부와 조건 확인'],
    ['broker', '중개사와 확인·설명 자료', '중개사무소 등록 여부, 중개보수 산출 내역과 확인·설명서 근거자료 확인'],
  ] },
  { id: 'agreement', title: '서명·송금 전', critical: true, items: [
    ['terms', '약정 초안과 지급 일정', '매매가, 지급 금액·날짜, 본계약·잔금·인도 일정이 합의 내용과 일치'],
    ['deposit', '먼저 보내는 돈의 성격', '약정금·가계약금이 어디에 충당되는지, 본계약 불발 시 반환·해제 조건을 서면으로 확인'],
    ['conditions', '특약으로 확인할 조건', '대출이나 허가 관련 불발, 권리 말소, 하자 수리, 퇴거·인도 책임을 필요한 경우 명시'],
    ['payment', '송금 직전 등기와 수취인 재확인', '송금 전에 권리 변동, 계좌 명의, 대금 수령 권한과 증빙을 다시 확인'],
  ] },
];

export const checklistSources = [
  ['공인중개사법 제25조', 'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1032085021'],
  ['인터넷등기소', 'https://www.iros.go.kr/'],
  ['국토교통부 실거래가', 'https://rt.molit.go.kr/pt/gis/gis.do?mobileat=&srhthingsecd=a'],
  ['정부24 토지이용계획', 'https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=15000000013'],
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
