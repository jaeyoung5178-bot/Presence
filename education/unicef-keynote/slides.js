/* PEACEMAKER × UNICEF · 유니세프 체리티교육 (신입 키노트)
   글은 짧게: 제목 한 줄 + 한 줄 설명. 줄바꿈은 \n 으로 직접 넣는다(자동 줄바꿈 없음).
   steps 가 있는 장면(where, gallery)과 퀴즈(quiz, updown)는 다음 버튼으로 한 단계씩 진행되고, 다시 오면 처음부터.
   internal:true 장면은 공유 주소(/unicef/)에서는 빠진다(외부 유출 금지 자료).
   video: {type:'youtube', id} 또는 {type:'file', src, poster} · bg 로 배경 사진 지정 가능 */
window.DECK = {
  title: "PEACEMAKER × UNICEF · 유니세프 체리티교육",
  slides: [
  /* ───────── 오프닝 ───────── */
  {layout:"cover", section:"오프닝",
   kicker:"PEACEMAKER × UNICEF",
   title:"모든 어린이를 위해",
   sub:"유니세프 체리티교육 · 신입 키노트",
   notes:"오늘의 목표 한 문장: 유니세프를 외우는 시간이 아니라, 내 말로 전할 수 있게 되는 시간."},

  {layout:"video", section:"오프닝", title:"유니세프 한국위원회\n기관 소개",
   label:"영상", video:{type:"youtube", id:"ocR3TT6DF3c"},
   notes:"영상 후: 기억에 남는 단어 하나씩 말해 보기."},

  /* ───────── 01 유니세프는 어디에 ───────── */
  {layout:"where", section:"유니세프는 어디에", kicker:"WHERE WE WORK", title:"유니세프는 어디에 있을까요?",
   tabs:[
     {name:"도움을 받는 나라", big:"158", unit:"개 나라", line:"7개 지역, 158개 국가사무소", img:"assets/map-receive.webp",
      list:[["라틴아메리카·카리브해","36"],["동아시아·태평양","27"],["서부·중앙아프리카","24"],["유럽·중앙아시아","22"],["동남아프리카","21"],["중동·북아프리카","20"],["남아시아","8"]]},
     {name:"유니세프 본부", big:"뉴욕", unit:"", line:"본부는 미국 뉴욕, 구호물품은 전 세계 물류센터에서", img:"assets/map-hq.webp",
      list:[["본부","미국 뉴욕"],["구호물품 물류센터","5개국"],["직원","15,000명+"]]},
     {name:"도움을 주는 나라", big:"32", unit:"개 나라", line:"그리고 그중 하나가 대한민국", img:"",
      list:[["활동 국가와 영토","190여 개"],["도움을 받는 나라","158"],["도움을 주는 나라","32"]]}],
   notes:"유니세프 한국위원회 '활동 지역' 페이지를 옮겨 온 장면. 다음 버튼으로 탭이 넘어갑니다. 다음 퀴즈 3개로 바로 확인!"},

  {layout:"quiz", section:"유니세프는 어디에", num:"QUIZ 1",
   q:"유니세프 본부는\n미국 [    ]에 있습니다.",
   choices:["워싱턴 D.C.","뉴욕","로스앤젤레스","제네바"], answer:1,
   reveal:"정답, 뉴욕!",
   detail:"제네바를 고른 분… 스위스는 미국이 아니에요 😉",
   notes:"방금 본 지도를 기억하는지 확인. 손을 들거나 번호로 외치게."},

  {layout:"quiz", section:"유니세프는 어디에", num:"QUIZ 2",
   q:"유니세프는 전 세계\n약 [    ]개 나라와 영토에서 일합니다.",
   choices:["50","100","150","190"], answer:3,
   reveal:"정답, 190여 개!",
   detail:"받는 나라 158 + 주는 나라 32 = 190",
   notes:"출처: 유니세프 한국위원회 '활동 지역' 페이지."},

  {layout:"quiz", section:"유니세프는 어디에", num:"QUIZ 3",
   q:"유니세프 직원 약 15,000명 중\n[    ]%는 개발도상국 현장에서 일합니다.",
   choices:["15%","35%","60%","85%"], answer:3,
   reveal:"정답, 85%!",
   detail:"열 명 중 여덟 명 이상이 현장에 있습니다.",
   notes:"그래서 재난 전에도, 중에도, 후에도 어린이 곁에 있을 수 있습니다."},

  /* ───────── 02 우리와 다르지 않습니다 ───────── */
  {layout:"photo", section:"우리와 다르지 않습니다", img:"assets/slogan-not-different.webp", fit:"contain", tone:"dark",
   caption:"현장에서 가장 많이 듣는 말", credit:"© UNICEF",
   notes:"사진을 보여주고 잠시 멈춥니다. 왼쪽은 70여 년 전 한국, 오른쪽은 지금 어딘가의 어린이."},

  {layout:"pair", section:"우리와 다르지 않습니다", title:"70년 전 우리, 그리고 지금 그들",
   items:[["assets/korea-1950s-hope.webp","1950 – 1970년대 · 한국"],["assets/global-hope-today.webp","지금 · 전 세계 어린이"]],
   notes:"식량, 백신, 교육. 70년 전 한국이 받은 세 가지와 그대로 겹칩니다."},

  {layout:"video", section:"우리와 다르지 않습니다", title:"우리와 다르지 않습니다",
   label:"영상 · 후원자편", video:{type:"youtube", id:"mVBFfD9DHMQ"},
   notes:"영상 후: '내 주변에도 어려운 사람 많은데'라는 말에 이제 뭐라고 답할까요?"},

  {layout:"statement", section:"우리와 다르지 않습니다", kicker:"1994",
   title:"받던 나라에서\n주는 나라로",
   sub:"개발도상국에서 공여국이 된, 유일한 나라",
   notes:"1950년부터 도움을 받던 한국에 1994년 유니세프 한국위원회가 출범했습니다."},

  {layout:"heart", section:"우리와 다르지 않습니다", kicker:"그러나",
   title:"주는 나라가 된 한국,\n아이들의 마음은 괜찮을까요?",
   sub:"OECD 자살률 1위 · 22년째 이어지는 그림자",
   tag:"유니세프 마음처방소 · 국내 아동 마음건강 사업",
   imgs:["assets/heart-booth.webp","assets/heart-cert.webp"],
   notes:"유니세프는 해외만 돕지 않습니다. 국내 아이들의 정서 발달과 마음건강을 위한 캠페인·교육 프로그램도 운영합니다. 숫자는 짧게만 언급하고 방법·사례 이야기는 하지 않습니다."},

  /* ───────── 03 현장의 도구 ───────── */
  {layout:"kit", section:"현장의 도구", internal:true, kicker:"영양 · MUAC",
   title:"줄자 하나로 영양실조를 찾습니다",
   sub:"글을 몰라도, 색만 보면 바로 압니다",
   items:[["assets/muac-tape.webp","팔둘레 측정 줄자"],["assets/muac-arm1.webp","팔뚝을 감아서"],["assets/muac-arm2.webp","색으로 바로 판단"]],
   chips:[["red","심각한 영양실조"],["yellow","영양실조"],["green","정상"]],
   notes:"부종에도 영향을 덜 받는 팔뚝 둘레로 잽니다. 휴대가 쉬워 짧은 시간에 많은 어린이를 확인할 수 있습니다."},

  {layout:"kit", section:"현장의 도구", internal:true, kicker:"영양 · 치료식",
   title:"영양실조 치료는 3단계",
   sub:"안정화 → 영양 복구 → 바로 먹는 치료식",
   items:[["assets/f75.webp","1  안정화 · F-75"],["assets/f100.webp","2  영양 복구 · F-100"],["assets/plumpy.webp","3  플럼피넛 · 조리 없이 바로"]],
   notes:"F-75, F-100은 치료용 분유, 플럼피넛(RUTF)은 물도 조리도 필요 없는 치료식입니다. 한 봉지 500kcal."},

  {layout:"updown", section:"현장의 도구", num:"UP & DOWN",
   ref:"83억", refLabel:"전 세계 인구 · 2026년 12월 추정",
   q:"지금까지 어린이에게 간 플럼피넛,\n83억보다 많을까요, 적을까요?",
   answer:"DOWN", value:"78억 개",
   detail:"전 세계 인구와 맞먹는 숫자의 치료식이 어린이에게 닿았습니다.",
   notes:"78억 개는 교육 자료 기준 수치입니다(출처 확인 필요). '구조된 인원'이 아니라 '봉지 수'로 말해 주세요. 한 어린이가 회복하는 데 여러 봉지가 필요합니다."},

  {layout:"kit", section:"현장의 도구", internal:true, kicker:"식수와 위생",
   title:"작은 한 봉지, 한 알이 생명을 지킵니다",
   sub:"",
   items:[["assets/ors1.webp","구강수분보충염(ORS)"],["assets/ors2.webp","탈수증 치료 · 소금과 설탕"],["assets/pur1.webp","식수정화제"],["assets/pur2.webp","1정에 물 4–5리터"]],
   notes:"식수정화제는 상하수도 시설 개선과 함께 보급됩니다. 부피가 작아 운송이 쉽습니다."},

  {layout:"collage", section:"현장의 도구", kicker:"본사 체험",
   title:"유니세프 본사에서 직접 보고 왔습니다",
   photos:[
     ["assets/hq-02.webp","1989년 11월 20일, 모든 어린이를 위한 약속","유엔아동권리협약","60% 40%"],
     ["assets/hq-11.webp","1946년부터 이어진 약속","유니세프의 역사 벽","50% 45%"],
     ["assets/hq-06.webp","줄자 하나로 영양실조를 찾습니다","팔둘레 측정 줄자","50% 30%"],
     ["assets/hq-07.webp","재고, 확인하고, 치료식을 정합니다","체중 측정 인형","50% 55%"],
     ["assets/hq-04.webp","RUTF, 바로 먹는 치료식","물도 조리도 필요 없습니다","50% 55%"],
     ["assets/hq-05.webp","한 봉지 = 500kcal","포장에 적힌 그대로","50% 60%"],
     ["assets/hq-03.webp","백신은 차가워야 살아 있습니다","백신 운반용 콜드박스","55% 60%"],
     ["assets/hq-08.webp","깨끗한 물을 위해 떠나는 길","물통 들기 체험","55% 50%"],
     ["assets/hq-13.webp","예멘에 사는 아나스의 하루","체험관 영상","50% 40%"],
     ["assets/hq-14.webp","12살, 하루 11시간 철을 자르는 아이","가족의 생계를 맡은 아나스","40% 45%"],
     ["assets/hq-15.webp","학교에 가지 못하는 이유는?","학교에 못 가는 이유","65% 30%"],
     ["assets/hq-09.webp","상자 하나가 교실이 됩니다","학교 상자","55% 55%"],
     ["assets/hq-10.webp","모든 어린이는 배울 권리가 있습니다","체험관 해설","45% 45%"],
     ["assets/hq-01.webp","상자마다 이름이 있습니다","구호물품 선반","60% 40%"]],
   notes:"한 장에 체험 사진을 모았습니다. 두세 장만 짚어서 이야기하고, 다음 영상으로 넘어가세요."},

  {layout:"video", section:"현장의 도구", title:"권리 인형이\n들려주는 이야기",
   label:"본사 체험 영상", video:{type:"file", src:"assets/hq-video.mp4", poster:"assets/hq-video-poster.jpg"},
   notes:"인형마다 권리 하나씩이 적혀 있습니다."},

  /* ───────── 04 현장을 바꾸는 도움 ───────── */
  {layout:"video", section:"현장을 바꾸는 도움", title:"가장 먼저 도착하고,\n가장 늦게 떠납니다",
   label:"FIRST IN, LAST OUT", video:{type:"youtube", id:"u8ePZB6zU7w"},
   notes:"영상 후 30초 정적. '가장 먼저, 가장 늦게'가 왜 중요할까요?"},

  {layout:"video", section:"현장을 바꾸는 도움", title:"세상 모든 전쟁이\n사라지는 날까지",
   label:"영상 · 사마라 편", video:{type:"youtube", id:"B8G9YXEsJw0"},
   notes:"전쟁 속 어린이 이야기. 감정이 무거울 수 있으니 영상 후 잠시 정적."},

  {layout:"photo", section:"현장을 바꾸는 도움", img:"assets/child-wall.webp", fit:"cover", focus:"60% 40%",
   kicker:"SOLUTION", caption:"시민과 함께\n현장을 바꿉니다", sub:"한 사람의 정기후원이, 한 어린이의 내일로",
   notes:"슬픔에서 해결로 넘어가는 지점. 우리는 동정이 아니라 해결에 참여할 기회를 전합니다."},

  {layout:"video", section:"현장을 바꾸는 도움", title:"식수와 위생",
   label:"영상", video:{type:"youtube", id:"bqlPs9GCaXM"},
   notes:"앞에서 본 식수정화제, 물통 체험과 연결."},

  {layout:"video", section:"현장을 바꾸는 도움", title:"2025년,\n후원자님이 만드신 변화",
   label:"영상 · 연차보고서", video:{type:"youtube", id:"CM1vrE3GvvU"},
   notes:"주어는 유니세프가 아니라 후원자입니다."},

  /* ───────── 05 함께하는 사람들 ───────── */
  {layout:"ambassadors", section:"함께하는 사람들", kicker:"UNICEF PEOPLE", title:"유니세프와 함께하는 사람들",
   photos:[
     ["assets/amb-kimhyesoo.webp","김혜수","친선대사"],
     ["assets/amb-gongyoo.webp","공유","배우"],
     ["assets/amb-yuna.webp","김연아","글로벌 친선대사"],
     ["assets/amb-jisung.webp","지성","친선대사"],
     ["assets/amb-felix.webp","필릭스","친선대사"],
     ["assets/amb-faker.webp","이상혁 Faker","유니세프 산타"],
     ["assets/amb-me.webp","임재영","PEACEMAKER", "me"]],
   more:["장사익","원빈","김래원","최시원","이보영","故 안성기","정명훈","라민 야말","데이비드 베컴","리오넬 메시","밀리 바비 브라운","케이티 페리","올랜도 블룸","성룡","샤키라"],
   foot:"1954년 대니 케이부터 지금까지, 250명이 넘는 홍보대사",
   notes:"마지막 사진은 저(임재영)입니다. 유명인만의 일이 아니라는 걸 보여주는 포인트. 다음 장으로 넘어가며 '그 다음은?'"},

  {layout:"you", section:"함께하는 사람들", title:"다음은 여러분입니다!",
   notes:"빈칸을 가리키며 잠시 멈춥니다. 오늘 이 자리의 모두가 다음 얼굴입니다."},

  {layout:"video", section:"함께하는 사람들", title:"'FAKER' 이상혁이\n유니세프 산타가 된 이유",
   label:"영상", video:{type:"youtube", id:"mxT8oiuq6_Q"},
   notes:"유명한 사람도 결국 한 명의 후원자."},

  {layout:"video", section:"함께하는 사람들", title:"유니세프의 조구만 꽃가게",
   label:"영상 · 고양국제꽃박람회 팝업", video:{type:"youtube", id:"pnQjg1ueepc"},
   notes:"거리 모금 말고도 팝업·캠페인으로 시민을 만납니다. 우리가 만나는 시민이 이미 유니세프를 본 적이 있을 수 있어요."},

  /* ───────── 06 모금가의 약속 ───────── */
  {layout:"section", section:"캠페이너 윤리강령", num:"06", title:"캠페이너\n윤리강령", sub:"한 사람의 선택이 F2F 전체를 지킵니다",
   notes:"여기서부터 윤리강령 파트. 분위기를 한 번 정리하고 시작하세요."},

  {layout:"promise", section:"캠페이너 윤리강령", kicker:"캠페이너의 약속",
   title:"한 시민의 선의를,\n한 어린이의 보호로",
   items:["18세 미만에게 다가가지 않습니다","거절하면 따라가지 않습니다","한 대화에 3번 넘게 권하지 않습니다","길을 막아 세우지 않습니다"],
   img:"assets/promise-hands.png",
   notes:"윤리강령 '후원자 모집' 조항. F2F 시장을 지키는 핵심은 모금가의 윤리입니다."},

  {layout:"voc", section:"캠페이너 윤리강령", title:"후원자는 다 기억합니다",
   good:["거절했는데도 끝까지 웃으며 인사해줘서\n결국 다시 말씀드려 가입했어요","왜 정기후원이어야 하는지\n명확하게 알려줘서 좋았어요"],
   bad:["거절하니까 표정이 싹 바뀌더라고요","단돈 500원이면 된다더니\n3만원이 빠져나갔다","서명인 줄 알았는데 후원이었다"],
   foot:"칭찬도 불만도, 결국 ‘태도’의 기록",
   notes:"실제 VOC. 불만 하나씩 읽고 '이 말이 나오지 않으려면?'을 묻습니다."},

  {layout:"cards", section:"캠페이너 윤리강령", title:"퀄리티는 세 가지로 지킵니다",
   cards:[["01","충분한 안내","즉시출금과 정기후원을\n충분히 설명합니다"],["02","명확한 동의","두 가지 모두\n분명히 동의받습니다"],["03","정확한 정보","정보는 정확하게,\n유효성 검사는 반드시"]],
   foot:"퀄리티 없는 후원은 성과가 아니라 리스크입니다",
   notes:"성과와 유지율은 연결된 구조입니다."},

  {layout:"cards", section:"캠페이너 윤리강령", title:"이건 실수가 아니라 범죄입니다", tone:"alert",
   cards:[["캡처·저장","후원자 정보를\n캡처하거나 따로 저장","5년 이하 징역\n5천만원 이하 벌금"],["전달","정보를 넘겨\n다른 사람 성과로 등록","5년 이하 징역\n5천만원 이하 벌금"],["임의 등록","동의 없이 등록,\n완료 전 '완료' 안내","3년 이하 징역\n3천만원 이하 벌금"]],
   foot:"개인정보 보호법 위반 · ‘신입 성과 챙겨주기’도 예외가 아닙니다",
   notes:"겁주기보다 '나와 동료를 지키는 선'으로 설명하세요. 사안에 따라 형법상 책임까지 갈 수 있습니다."},

  {layout:"closing", section:"캠페이너 윤리강령",
   title:"우리의 선택이\n어린이의 내일을, 나의 내일을\n만듭니다.",
   sub:"PEACEMAKER × UNICEF · for every child",
   notes:"오늘 가장 기억에 남는 장면 하나, 내일 현장에서 쓸 한 문장을 나누고 끝."}
  ]
};
