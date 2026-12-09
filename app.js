/* ==========================================================================
   CarePick - Interactive Application Controller JS
   ========================================================================== */

const COUGH_AND_THROAT_REASON = '기침, 발열, 목 부음이 함께 입력되어 이비인후과를 안내해요.';

const KOREAN_L = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const KOREAN_V = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
const KOREAN_T = ['', 'ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const KOREAN_DOUBLE = { 'ㄱㄱ':'ㄲ', 'ㄷㄷ':'ㄸ', 'ㅂㅂ':'ㅃ', 'ㅅㅅ':'ㅆ', 'ㅈㅈ':'ㅉ', 'ㅗㅏ':'ㅘ', 'ㅗㅐ':'ㅙ', 'ㅗㅣ':'ㅚ', 'ㅜㅓ':'ㅝ', 'ㅜㅔ':'ㅞ', 'ㅜㅣ':'ㅟ', 'ㅡㅣ':'ㅢ' };
function normalizeKoreanJamo(raw) {
    const chars = [];
    for (let i = 0; i < raw.length; i++) {
        const pair = raw[i] + (raw[i + 1] || '');
        if (KOREAN_DOUBLE[pair]) {
            chars.push(KOREAN_DOUBLE[pair]);
            i++;
        } else chars.push(raw[i]);
    }
    return chars;
}
function composeKoreanJamo(raw) {
    const chars = normalizeKoreanJamo(raw);
    let out = '';
    for (let i = 0; i < chars.length;) {
        const l = KOREAN_L.indexOf(chars[i]);
        const v = i + 1 < chars.length ? KOREAN_V.indexOf(chars[i + 1]) : -1;
        if (l >= 0 && v >= 0) {
            let t = 0;
            if (i + 2 < chars.length) {
                const ti = KOREAN_T.indexOf(chars[i + 2]);
                const nextL = i + 3 < chars.length ? KOREAN_L.indexOf(chars[i + 3]) : -1;
                const nextV = i + 4 < chars.length ? KOREAN_V.indexOf(chars[i + 4]) : -1;
                if (ti > 0) {
                    t = nextV >= 0 && nextL >= 0 ? ti : (KOREAN_V.indexOf(chars[i + 3]) >= 0 ? 0 : ti);
                }
            }
            out += String.fromCharCode(0xac00 + (l * 21 + v) * 28 + t);
            i += 2 + (t ? 1 : 0);
        } else {
            out += raw[i++];
        }
    }
    return out;
}

class CarePickApp {
    constructor() {
        this.virtualJamoBuffer = '';
        this.virtualKeyboardPointer = false;
        // 1. 애플리케이션 시뮬레이터 상태 데이터 정의
        this.currentState = {
            activeScreen: 'home',
            mode: 'hifi',       // 'wireframe' or 'hifi'
            theme: 'light',     // 'light' or 'dark'
            
            // AI 분석 데이터
            analyzing: false,
            symptomInput: '',
            analyzedDept: '이비인후과',
            analyzedDanger: '낮음', // '낮음', '주의', '긴급', '보통'
            analyzedDangerScore: 30, // 0 - 100
            analyzedReason: COUGH_AND_THROAT_REASON,
            analyzedDisease: '편도염',
            analyzedDiseaseProb: '82%',
            
            // 예약 데이터
            selectedHospitalIndex: 0,
            bookedHospital: '하트서울내과의원',
            bookedDoctor: '김민준 의사 (순환기 전문의)',
            isBooked: false,
            consultationType: 'telecare', // 'telecare' or 'inperson'
            medicationActive: false,
            
            // 진료 및 처방 배송 데이터
            telecareCallState: 'idle', // 'idle', 'waiting', 'active', 'inperson_active', 'finished'
            prescriptionUnlocked: false,
            prescriptionId: 'Rx-20260703-12',
            deliveryStep: 0, // 0: 대기, 1: 접수, 2: 조제중, 3: 배송중, 4: 배송완료
            deliveryTimer: null,
            
            // 복약 안전 확인 데이터
            userDrugs: [], // array of { name, type }
            
            // 마이케어 데이터
            activeChartMetric: 'bp', // 'bp' (혈압) or 'steps' (걸음수)

            // 가족 프로필 DB
            activeFamilyMember: 'self',
            familyProfiles: {
                self: {
                    name: '이지은 님',
                    avatar: 'assets/avatars/profile-self.webp',
                    healthState: '아주 좋음',
                    steps: '9,487 걸음',
                    bp: '120/80 정상',
                    defaultDept: '이비인후과',
                    defaultDisease: '편도염',
                    defaultReason: COUGH_AND_THROAT_REASON,
                    avatarBg: 'rgba(15, 98, 254, 0.08)',
                    historyCount: '총 2건의 기록 있음',
                    recentHosp: '연세가정의학과의원',
                    recentDept: '가정의학과 • 감기 몸살 증상',
                    recentDate: '2026.07.10 (금)',
                    diagDisease: '급성 편도염',
                    diagDesc: '목 통증, 발열, 오한 증상을 진찰한 결과, 편도 점막의 급성 염증과 부종이 진단되었습니다.',
                    diagDosage: '1일 3회 / 매 식후 30분 / 7일분',
                    diagWarning: '졸음을 유발할 수 있으니 운전 및 기계 조작 주의, 음주 금지',
                    diagRecovery: '5일 ~ 7일 (안정 및 수분 섭취 필요)',
                    ageGenderBlood: '여성, 만 21세',
                    notification: '비대면 진료 처방약 배송 조회가 활성화되었습니다. 연세가정의학과의원 처방약이 접수되어 오늘 21:00 내로 배송 완료될 예정입니다.',
                    gridHeightWeight: '165 cm / 52 kg',
                    gridBloodType: 'A형 (Rh+)',
                    metricSteps: 5247,
                    metricWater: 1.6,
                    medSchedule: '복용중 (1/2)',
                    medScheduleGenerated: true,
                    medAllergy: '페니실린계 항생제 (발진/부종)',
                    medSchedule: '아침 복용 완료 (1/2)',
                    gridChronicDisease: '없음 (건강함)',
                    gridRxCount: '총 2건',
                    medPlan: '복용 완료',
                    medRemaining: '0개 / 3정 복용',
                    medTimer: '오후 8시 예정',
                    historyList: [
                        {
                            id: 'self-1',
                            date: '2026.07.10 (금)',
                            hosp: '연세가정의학과의원',
                            dept: '가정의학과 • 감기 몸살 증상',
                            disease: '급성 편도염',
                            diagDisease: '급성 편도염',
                            diagDesc: '목 통증, 발열, 오한 증상을 진찰한 결과, 편도 점막의 급성 염증과 부종이 진단되었습니다.',
                            diagDosage: '1일 3회 / 매 식후 30분 / 7일분',
                            diagWarning: '졸음을 유발할 수 있으니 운전 및 기계 조작 주의, 음주 금지',
                            diagRecovery: '5일 ~ 7일 (안정 및 수분 섭취 필요)'
                        },
                        {
                            id: 'self-2',
                            date: '2026.08.11 (화)',
                            hosp: '하트서울내과의원',
                            dept: '이비인후과 • 알레르기성 비염',
                            disease: '알레르기성 비염',
                            diagDisease: '알레르기성 비염',
                            diagDesc: '콧물, 재채기, 코막힘 증상 검진 결과, 급성 알레르기 반응에 의한 비점막 충혈 및 비후 소견이 확인되었습니다.',
                            diagDosage: '1일 1회 / 매일 취침 전 1정 / 14일분',
                            diagWarning: '복용 후 매우 졸릴 수 있으므로 취침 전에 복용하고 음주를 피하십시오.',
                            diagRecovery: '증상 완화 시 복용 중단 가능 (꽃가루/먼지 회피 권장)'
                        }
                    ]
                },
                child: {
                    name: '이태준 님',
                    avatar: 'assets/avatars/profile-father-storybook.webp',
                    healthState: '주의 (심장 건강 관리)',
                    steps: '3,120 걸음',
                    bp: '95/60 정상',
                    defaultDept: '순환기내과',
                    defaultDisease: '심장판막증',
                    defaultReason: '심장판막 기능을 꾸준히 확인하고 정기적인 심장 검진을 받는 것이 필요합니다.',
                    avatarBg: 'rgba(18, 183, 106, 0.08)',
                    historyCount: '총 1건의 기록 있음',
                    recentHosp: '서울대학교병원',
                    recentDept: '진료과: 순환기내과 • 심장판막증',
                    recentDate: '2026.07.10 (금)',
                    diagDisease: '심장판막증',
                    diagDesc: '심장 기능과 혈류 상태를 확인한 결과, 지속적인 심혈관 관리와 정기 검진이 필요합니다.',
                    diagDosage: '처방에 따라 1일 2회 복용',
                    diagWarning: '가슴 통증이나 호흡 곤란이 심해지면 즉시 119 또는 응급실에 연락하세요.',
                    diagRecovery: '규칙적인 복약과 생활 습관 관리로 심장 건강을 꾸준히 확인하세요.',
                    ageGenderBlood: '남성, 만 50세 • 혈액형 O형',
                    notification: '이태준 님은 심장판막 정기 검진 예정입니다. 가슴 통증이나 호흡 곤란이 있으면 즉시 진료를 받으세요.',
                    gridHeightWeight: '176 cm / 73 kg',
                    gridBloodType: 'O형 (Rh+)',
                    metricSteps: 7160,
                    metricWater: 1.2,
                    medAllergy: '아세트아미노펜 (간 기능 주의)',
                    medSchedule: '점심 복용 예정 (0/2)',
                    gridChronicDisease: '심장판막증',
                    gridRxCount: '총 1건',
                    medPlan: '복용 대기',
                    medRemaining: '2개 / 3정 복용',
                    medTimer: '오후 1시 예정',
                    historyList: [
                        {
                            id: 'child-1',
                            date: '2026.07.10 (금)',
                            hosp: '서울대학교병원',
                            dept: '진료과: 순환기내과 • 심장판막증',
                            disease: '심장판막증',
                            diagDisease: '심장판막증',
                            diagDesc: '심장 기능과 혈류 상태를 확인한 결과, 지속적인 심혈관 관리와 정기 검진이 필요합니다.',
                            diagDosage: '처방에 따라 1일 2회 복용',
                            diagWarning: '가슴 통증이나 호흡 곤란이 심해지면 즉시 119 또는 응급실에 연락하세요.',
                            diagRecovery: '규칙적인 복약과 생활 습관 관리로 심장 건강을 꾸준히 확인하세요.'
                        }
                    ]
                },
                mother: {
                    name: '윤세하 님',
                    avatar: 'assets/avatars/profile-mother-storybook.webp',
                    healthState: '주의 (경도 고혈압)',
                    steps: '1,520 걸음',
                    bp: '138/85 경도고혈압',
                    defaultDept: '순환기내과',
                    defaultDisease: '본태성 고혈압',
                    defaultReason: '혈압 수치와 기존 고혈압 이력을 고려해 꾸준한 혈압 관리가 필요합니다.',
                    avatarBg: 'rgba(174, 62, 201, 0.08)',
                    historyCount: '총 2건의 기록 있음',
                    recentHosp: '서울내과의원',
                    recentDept: '진료과: 일반내과 • 혈압 관리',
                    recentDate: '2026.06.12 (금)',
                    diagDisease: '본태성 고혈압',
                    diagDesc: '지속적인 혈압 상승 소견(140/90 mmHg 이상)이 관찰되어 혈압 조절과 정기적인 관리가 필요합니다.',
                    diagDosage: '1일 1회 / 매일 아침 식후 30분 / 30일분',
                    diagWarning: '약 복용을 임의로 중단하지 말고 어지럼증이나 심한 두통이 있으면 진료를 받으세요.',
                    diagRecovery: '지속적인 약물 복용 및 정기 혈압 검사 필수',
                    ageGenderBlood: '여성, 만 45세 • 혈액형 A형',
                    notification: '윤세하 님의 오늘 오후 혈압 측정 시간이 경과했습니다. 가정 내 혈압계를 사용하여 안정 상태에서 2회 측정 후 건강 리포트에 등록해 주세요.',
                    gridHeightWeight: '158 cm / 55 kg',
                    gridBloodType: 'A형 (Rh+)',
                    metricSteps: 5360,
                    metricWater: 0.8,
                    medAllergy: '아스피린 / NSAID 소염진통제',
                    medSchedule: '저녁 복용 예정 (0/2)',
                    gridChronicDisease: '고혈압, 퇴행성 관절염',
                    gridRxCount: '총 2건',
                    medPlan: '복용 예정',
                    medRemaining: '1정 / 1정 복용',
                    medTimer: '오후 9시 예정',
                    historyList: [
                        {
                            id: 'mother-2',
                            date: '2026.06.12 (금)',
                            hosp: '서울내과의원',
                            dept: '진료과: 일반내과 • 혈압 관리',
                            disease: '본태성 고혈압',
                            diagDisease: '본태성 고혈압',
                            diagDesc: '지속적인 혈압 상승 소견(140/90 mmHg 이상)이 관찰되어 심혈관계 예방 관리를 위한 1차 혈압 조절 약물 처방을 시행합니다.',
                            diagDosage: '1일 1회 / 매일 아침 식후 30분 / 30일분',
                            diagWarning: '자의로 약물 복용을 중단하면 혈압 반동 상승의 위험이 있으니 매일 규칙적으로 복용하십시오.',
                            diagRecovery: '정기적인 가정 혈압 측정 및 식이 조절 병행 필수'
                        },
                        {
                            id: 'mother-3',
                            date: '2026.05.08 (금)',
                            hosp: '참편한정형외과의원',
                            dept: '진료과: 정형외과 • 무릎 관절 통증',
                            disease: '퇴행성 관절염',
                            diagDisease: '퇴행성 관절염',
                            diagDesc: '양측 무릎 관절의 만성 통증 및 가동범위 제한 증상으로 관절 연골 마모에 따른 퇴행성 관절 질환으로 진단됩니다.',
                            diagDosage: '1일 2회 / 아침·저녁 식후 30분 / 14일분',
                            diagWarning: '위장 장애가 발생할 수 있으니 반드시 식후 즉시 복용하시고 위장약과 병용하십시오.',
                            diagRecovery: '과도한 계단 오르내리기를 피하고 온찜질 및 무릎 주변 근력 강화 요망'
                        }
                    ]
                }
            }
        };

        // 병원 DB 데이터셋
        this.hospitalsDb = [
            { 
                name: '하트서울내과의원', 
                docName: '김민준 의사 (순환기 전문의)', 
                dept: '순환기내과', 
                rating: '★ 4.8', 
                distance: '350m', 
                tag: '순환기 전문', 
                lat: 37.5682, 
                lng: 126.9768, 
                reviews: 142,
                waitTime: '2분',
                estimatedFee: '5,200원',
                favorite: false,
                doctors: [
                    { name: '김민준 의사', desc: '순환기 전문의 (대표원장)' },
                    { name: '최윤서 의사', desc: '내과 전문의 (부원장)' }
                ],
                reviewsList: [
                    { author: '김*민', rating: '★ 5', content: '대기 시간이 정말 거의 없고 원장님이 매우 친절하게 심장 초음파를 잘 봐주십니다. 강력 추천해요!' },
                    { author: '이*정', rating: '★ 5', content: '비대면 진료가 엄청 편리하네요. 처방약 배달까지 실시간으로 추적 가능해서 신뢰가 갑니다.' },
                    { author: '박*우', rating: '★ 4', content: '병원이 깔끔하고 쾌적해요. 주차가 조금 복잡하지만 진료 실력은 정말 훌륭합니다.' }
                ]
            },
            { 
                name: '연세의학가정의학과', 
                docName: '이서진 의사 (가정의학과 전문의)', 
                dept: '가정의학과', 
                rating: '★ 4.5', 
                distance: '820m', 
                tag: '소아/청소년/가정의학', 
                lat: 37.5615, 
                lng: 126.9830, 
                reviews: 89,
                waitTime: '7분',
                estimatedFee: '4,800원',
                favorite: false,
                doctors: [
                    { name: '이서진 의사', desc: '가정의학과 전문의 (소아청소년 전문)' },
                    { name: '강현우 의사', desc: '가정의학과 전문의 (만성질환 케어)' }
                ],
                reviewsList: [
                    { author: '최*아', rating: '★ 5', content: '아이 감기 걸렸을 때 항상 가는데, 소아 진료 설명도 알기 쉽게 설명해 주시고 다정하셔서 좋습니다.' },
                    { author: '정*훈', rating: '★ 4', content: '동네에서 환자가 가장 많은 병원이라 그런지 친절하긴 하지만 대기 시간이 살짝 있었어요.' },
                    { author: '한*지', rating: '★ 5', content: '상담을 대충 넘기지 않고 하나하나 다 짚어주시는 모습에 늘 감동받습니다.' }
                ]
            },
            { 
                name: '튼튼종합내과', 
                docName: '박하민 의사 (내과 전문의)', 
                dept: '내과', 
                rating: '★ 4.9', 
                distance: '1.2km', 
                tag: '심장 초음파 진단 전문', 
                lat: 37.5715, 
                lng: 126.9850, 
                reviews: 235,
                waitTime: '15분',
                estimatedFee: '6,000원',
                favorite: false,
                doctors: [
                    { name: '박하민 의사', desc: '내과 전문의 (소화기 세부 전공)' },
                    { name: '정다은 의사', desc: '내과 전문의 (종합 건강 검진)' }
                ],
                reviewsList: [
                    { author: '임*혁', rating: '★ 5', content: '위내시경 검사 받았는데 하나도 안 아프고 편안하게 진행해 주셨어요. 결과 설명도 꼼꼼합니다.' },
                    { author: '윤*진', rating: '★ 5', content: '시설이 대학병원 수준으로 좋고 건강검진 받기에 가장 좋은 동네 병원인 것 같아요.' },
                    { author: '오*영', rating: '★ 5', content: '진료비도 합리적이고 박하민 원장님 실력이 매우 신뢰스럽습니다. 단골 예약입니다.' }
                ]
            }
        ];
        // 2. 화면별 와이어프레임 사양 및 설계 3원칙 설명 데이터
        this.screenSpecs = {
            'home': {
                num: '01',
                title: '홈 (Home) 화면',
                desc: '사용자가 앱에 접속했을 때 현재 건강 상태와 주요 기능을 한눈에 확인하고, 증상 분석을 시작할 수 있는 메인 화면입니다.',
                elements: [
                    '<strong>상단 바</strong>: CarePick 브랜드 아이덴티티를 나타내는 로고와 알림 함 배치',
                    '<strong>건강 정보 요약 카드</strong>: 걸음 수와 수분 섭취 달성도를 깔끔하게 요약하여 사용자의 상시 건강 확인 지원',
                    '<strong>메인 핵심 CTA</strong>: 가장 면적이 크고 대비가 강한 <strong>\'진료과 안내 시작\'</strong> 버튼을 한가운데에 배치하여 서비스 진입 유도 (Rule 1)',
                    '<strong>최근 진료 내역</strong>: 마지막 진료 정보를 제공하여 연속적인 헬스케어 맥락 제공'
                ],
                rule1: '<strong>홈 화면 적용:</strong> \'진료과 안내 시작\' 버튼에 선명한 컬러를 부여하여 전체 화면의 단일 핵심 행동(CTA)으로 강조했습니다.',
                rule2: '<strong>홈 화면 적용:</strong> 개인 건강 통계, 증상진단 배너, 최근 기록이 구조적 경계를 가진 독립 카드(Card) 컴포넌트로 나뉘어 담겨 정보 간 간섭 없이 시인성이 우수합니다.',
                rule3: '<strong>홈 화면 적용:</strong> 사용자 맞춤인 \'김민수 님 건강 상태\'와 핵심 기능 \'증상 분석\'을 레이아웃 최고 상단 및 대형 요소로 부각하고, 과거 기록 등 이력 정보는 아래쪽으로 배치했습니다.',
                hint: '화면 정중앙의 가장 크고 눈에 띄는 <strong>\'진료과 안내 시작\'</strong> 버튼을 눌러 진료과 안내 흐름로 진입할 수 있습니다.'
            },
            'symptom-check': {
                num: '02',
                title: '증상 분석 (Symptom Check)',
                desc: '현재 겪는 증상을 검색하거나 간편 태그로 입력하면, AI가 위험 등급과 적합 진료과를 고해상도 그래픽 데이터로 시각화하는 결과 중심의 설계 단계입니다.',
                elements: [
                    '<strong>증상 입력창</strong>: 직관적인 플레이스홀더를 가진 단일 검색바 형태',
                    '<strong>자주 검색하는 증상 태그</strong>: 타이핑 피로를 없애기 위한 다이내믹 피드백용 해시 태그 버튼 배열',
                    '<strong>위험도 신호 미터기</strong>: 안심(초록), 주의(노랑), 긴급(빨강)을 3단계 게이지로 매핑하여 직관적인 조치성 판단 제공',
                    '<strong>추천 진료과 정보 카드</strong>: AI 결과인 진료과 명칭과 세부 추천 근거를 가독성 높은 디자인 블록에 기재',
                    '<strong>서브 CTA 버튼</strong>: 결과 해석 후, 다음 흐름인 <strong>\'병원 추천 및 예약\'</strong> 단계로 매끄럽게 연결되는 버튼 배치'
                ],
                rule1: '<strong>증상 분석 적용:</strong> 증상 입력 전에는 검색/태그 입력을 유도하고, 분석 완료 후에는 하단에 생성되는 검은색(또는 강조색) <strong>\'추천 병원 및 비대면 예약 보기\'</strong> 버튼이 유일한 CTA로 부각되도록 처리했습니다.',
                rule2: '<strong>증상 분석 적용:</strong> 위험도 점수 미터기와 AI 진료과 추천 결과 카드가 단정하게 구성되어, 시선이 무분별하게 흩어지지 않고 핵심 진단에만 포커싱됩니다.',
                rule3: '<strong>증상 분석 적용:</strong> 분석 완료 시 위험도가 최상단에, 그 아래 구체적 진료과 추천 이유가 놓이고, 가장 아래에 액션 버튼을 두어 위에서 아래로 순차 리딩이 가능합니다.',
                hint: '검색창에 증상을 입력하고 엔터를 치거나, 아래의 자주 검색하는 증상 태그 중 <strong>\'가슴 통증\'</strong>을 클릭하여 AI 분석 성능을 시험해 보세요.'
            },
            'hospital-pick': {
                num: '03',
                title: '병원 추천 및 예약 (Hospital Pick)',
                desc: '진료과에 부합하는 주변 병원을 위치 및 영업 현황, 사용자 평점 기반으로 탐색하고 즉시 예약 단계를 이행하는 결제 직전의 핵심 스크린입니다.',
                elements: [
                    '<strong>검색 필터 그룹</strong>: 거리순/평점순 정렬 옵션 및 \'진료중\'인 병원만 필터링하는 토글 칩 구성',
                    '<strong>미니 지도 카드</strong>: 현재 위치 주변에 산재된 의료기관을 한눈에 파악할 수 있는 그래픽 SVG 맵 오버레이',
                    '<strong>병원 추천 목록</strong>: 반복되는 카드 디자인 패턴을 적용하여, 정보 비교(평점, 거리, 의사 정보) 효율 극대화',
                    '<strong>인라인 예약 CTA</strong>: 각 카드별로 하단에 <strong>\'비대면 예약\'</strong> 및 <strong>\'대면 예약\'</strong> 버튼을 분리 배치하여 즉각적인 진료 접수 지원'
                ],
                rule1: '<strong>병원 추천 적용:</strong> 목록 내 카드에 비대면 예약과 대면 예약 버튼을 동시에 제공하여 사용자가 원하는 형태의 예약을 한 번의 클릭으로 신속하게 개시할 수 있도록 개선했습니다.',
                rule2: '<strong>병원 추천 적용:</strong> 모든 병원 점포 정보는 엄격히 동일한 카드 규격을 유지하며 바둑판식 혹은 세로 스택형 리스트로 반복 나열되어 시각적 리듬감과 정돈감을 줍니다.',
                rule3: '<strong>병원 추천 적용:</strong> 필터 조건이 가장 위에 위치해 사용자가 목록의 대상을 설정하게 하고, 그 바로 아래 입체적 지도와 구체적 병원 리스트를 순서대로 제공합니다.',
                hint: '리스트의 첫 번째 카드인 <strong>\'하트서울내과의원\'</strong> 하단에 있는 <strong>\'비대면 예약\'</strong> 또는 <strong>\'대면 예약\'</strong> 버튼을 눌러 즉시 진료 단계로 진입하세요.'
            },
            'telecare': {
                num: '04',
                title: '진료 현황 (Treatment Status)',
                desc: '비대면 진료(상단 준비중 팝업, 예상 대기열, 비대면 화상 진료) 또는 대면 진료(예약 티켓, 방문접수 확인 및 접수 시작)가 이루어지는 실시간 시뮬레이션 단계입니다.',
                elements: [
                    '<strong>상태 표시 바</strong>: 예약 대기, 비대면 준비 중, 대면 예약 접수 완료 상태별 실시간 변화',
                    '<strong>대기 정보 카드</strong>: 비대면 진료 시 대기 순서(1번째) 및 예상 대기시간(2분) 표시',
                    '<strong>화상 진료 패널 (비대면)</strong>: LIVE 지표, 시간 타이머, 화상 프레임과 통화 컨트롤러',
                    '<strong>예약 접수 티켓 (대면)</strong>: 예약 내역(날짜/시간/병원)과 길찾기 시뮬레이션 버튼',
                    '<strong>대면 진료 진행 및 완료</strong>: 병원 내방 접수 완료 후 실제 의사 대면 진료 및 완료 처리 버튼'
                ],
                rule1: '<strong>진료 진행 적용:</strong> 비대면일 때는 \'화상 진료 시작\', 대면일 때는 \'병원 방문 접수 및 진료 시작\' 버튼이 단일 메인 CTA로 강조됩니다.',
                rule2: '<strong>진료 진행 적용:</strong> 의사 정보 카드, 대기시간 카드, 예약 티켓, 화상 캠 화면이 독립된 카드 구성요소로 정렬되어 있습니다.',
                rule3: '<strong>진료 진행 적용:</strong> 현재 진료의 종류와 대기/시간 상태를 화면 상단에 가장 크게 노출하며, 이동/방문 액션은 하단으로 순차 배치하였습니다.',
                hint: '비대면은 <strong>\'비대면 화상 진료 시작\'</strong>을, 대면은 <strong>\'길찾기\'</strong>를 체험한 후 <strong>\'병원 방문 접수 및 진료 시작\'</strong>을 클릭하여 진료를 진행하세요.'
            },
            'treatment-summary': {
                num: '05',
                title: '오늘의 진료 요약 (Summary)',
                desc: '진료 결과(진단명, 처방전), 복용 약의 성분과 병용 금기를 AI로 안전 확인하고, 약 배송 현황을 모니터링하는 상세 결과 뷰포트입니다.',
                elements: [
                    '<strong>진단 결과 카드</strong>: 의사가 판정한 질환 정보 및 진단 설명 수록',
                    '<strong>처방 요약 및 복용 가이드</strong>: 1일 복용 횟수, 복용 간격, 주의사항, 예상 완치 소요 기간 명시',
                    '<strong>처방약 배송/수령 트래커</strong>: 접수-조제-배송-완료 순서의 실시간 배송 프로세스',
                    '<strong>복약 안전 확인 검사기</strong>: 현재 섭취 중인 영양제 및 복용 약물을 등록하면, 동시 섭취 안전성을 4단계로 AI 분석 ()'
                ],
                rule1: '<strong>진료 요약 적용:</strong> 처방 내역 조회 및 추가 약물 등록을 통한 복약 안전 검토가 메인 태스크로 부각되도록 버튼을 구조화했습니다.',
                rule2: '<strong>진료 요약 적용:</strong> 진단 결과, 복용 지침, 처방약 배송, 복약 안전 체크 카드가 각각 다른 둥근 블록 카드로 정돈되어 시인성이 우수합니다.',
                rule3: '<strong>진료 요약 적용:</strong> 가장 중요한 질병 진단 결과를 페이지 맨 위에 배치하고, 처방 정보, 배송 정보, 영양제 안전성 순으로 배치했습니다.',
                hint: '<strong>\'기존 복용 약 / 영양제 추가 등록\'</strong> 버튼을 눌러 자주 먹는 제품을 추가하고 AI 상호작용 검사를 체험해 보세요.'
            },
            'my-care': {
                num: '06',
                title: '마이 케어 (My Care)',
                desc: '진료 이력, 발급 처방전 보관 상태 및 라이프 로그 건강 그래프(혈압/걸음 수)를 개인 맞춤 대시보드 형태로 종합 관리하는 관리 뷰포트입니다.',
                elements: [
                    '<strong>프로필 영역</strong>: 사용자의 간단 요약 정보 및 회원 등급 표시',
                    '<strong>인터랙티브 건강 차트</strong>: Canvas 벡터 렌더링으로 제작된 주간 건강 데이터 차트 탑재. \'혈압\', \'걸음 수\'를 필터 토글 칩으로 간편 전환 가능',
                    '<strong>이력 리스트 항목</strong>: 과거 진료, 보관 처방전, 진행 중 배송 현황 데이터를 목록식(Row List)으로 누적 보관',
                    '<strong>통합 액션 배너</strong>: 건강 리포트 내보내기 및 관리 기능을 가진 하단 버튼 배치'
                ],
                rule1: '<strong>마이케어 적용:</strong> 개인 정보 조회가 위주인 페이지 특성상 정보 가독성을 방해하지 않기 위해 하단의 <strong>\'건강 데이터 내보내기\'</strong>에만 외곽선 및 아이콘 포인트를 주어 과도한 강요 없이 하나의 CTA만 유지시켰습니다.',
                rule2: '<strong>마이케어 적용:</strong> 라이프 트렌드 통계 차트 블록과 건강 이력 리스트 메뉴들이 둥근 카드 모듈 안에 수납되어 다양한 정보가 섞이지 않도록 정돈했습니다.',
                rule3: '<strong>마이케어 적용:</strong> 사용자의 프로필 정체성을 가장 먼저 보여주고, 그 뒤 핵심 트렌드 그래프, 상세 리스트 항목 순으로 상세도를 심화하는 계층형 우선순위를 지켰습니다.',
                hint: '차트 카드의 <strong>\'혈압\'</strong>과 <strong>\'걸음 수\'</strong> 탭을 교차 클릭하여 동적 차트가 새로 렌더링되는 변화를 확인해 보고, 하단의 리스트에 진료 내용이 업데이트되었는지 확인해 보세요.'
            }
        };

        // 3. 차트 드로잉 관련 임시 데이터셋
        this.chartData = {
            bp: {
                labels: ['월', '화', '수', '목', '금', '토', '일'],
                sys: [120, 118, 125, 122, 119, 121, 120], // 수축기 혈압
                dia: [80, 78, 82, 80, 79, 81, 80]     // 이완기 혈압
            },
            steps: {
                labels: ['월', '화', '수', '목', '금', '토', '일'],
                values: [6200, 7800, 9400, 5100, 8432, 11200, 9500] // 걸음 수
            }
        };
    }

    // 초기화 및 이벤트 연결
    init() {
        const careDetails = [
            '- 하루 8시간 이상 수면<br>- 실내 습도는 50~60%로 유지',
            '- 미지근한 물을 자주 섭취<br>- 따뜻한 차나 도라지차는 목 통증을 완화하는 데 도움<br>- 자극적인 음식 대신 부드러운 음식 위주 섭취 권장',
            '- 카페인, 탄산음료 금지<br>- 음주와 흡연은 기도 점막을 건조하게 만들어 금지',
            '- 38.5도 이상의 고열이 48시간 이상 지속<br>- 음식물을 삼키기 힘들고 호흡 곤란 증상'
        ];
        document.querySelectorAll('#screen-custom-care-guide .card p').forEach((el, idx) => {
            if (idx > 0 && careDetails[idx - 1]) el.innerHTML = careDetails[idx - 1];
        });
        // 케어 가이드 기본 문구는 다른 화면이 제목을 바꾸기 전에(시작 시) 저장해야 기본값이 오염되지 않는다.
        this.guideDefaults = [...document.querySelectorAll('#screen-custom-care-guide .card p, #care-guide-condition-title, #screen-custom-care-guide .guide-section-title')]
            .map(el => ({ el, html: el.innerHTML }));
        this.cacheDomElements();
        this.bindEvents();
        this.initDialogAccessibility();
        this.applySavedSettings();
        // 진료 기록은 최신순으로(날짜 앞 10자리 YYYY.MM.DD 기준). 새 진료는 맨 앞에 추가된다.
        Object.values(this.currentState.familyProfiles || {}).forEach((profile) => {
            if (Array.isArray(profile.historyList)) profile.historyList.sort((a, b) => String(b.date).slice(0, 10).localeCompare(String(a.date).slice(0, 10)));
        });
        // 마이 케어 '진료 기록' 목록은 건강 관리 아래(화면 끝)에 둔다.
        const myCareContent = document.querySelector('#screen-my-care .screen-content');
        const historyTitle = document.getElementById('mycare-history-title');
        const historyList = document.getElementById('mycare-history-timeline');
        if (myCareContent && historyTitle && historyList) myCareContent.append(historyTitle, historyList);
        this.startStatusClock();
        this.navigateTo('home');
        this.switchProfile('self');
        this.drawChart();
        this.sortHospitals('가까운 거리순'); // 동적 카드 생성 및 정렬 초기 설정
        this.initMap(); // 지도 초기화 추가
    }

    initDialogAccessibility() {
        const definitions = [
            ['booking-modal-overlay', '진료 방식 선택', () => this.closeBookingModal()],
            ['booking-details-modal', '진료 예약 설정', () => this.closeBookingDetailsModal()],
            ['directions-modal', '병원 길찾기', () => this.toggleDirectionsModal(false)],
            ['cancel-confirm-modal', '예약 취소 확인', () => this.toggleCancelConfirmModal(false)],
            ['prescription-detail-modal', '처방전 상세', () => this.togglePrescriptionDetailModal(false)],
            ['safety-alert-modal', '복약 안전 안내', () => this.safetyAlertModal.classList.add('hidden')],
            ['family-profile-modal', '진료 받으실 분 선택', () => this.closeProfileModal()],
            ['hospital-reviews-modal', '병원 리뷰', () => this.closeReviewsModal()],
            ['settings-bottom-sheet', '마이케어 설정', () => this.closeSettingsSheet()]
        ];
        const dialogs = definitions.map(([id, label, close]) => ({ element: document.getElementById(id), label, close }))
            .filter(dialog => dialog.element);
        let active = null;
        let inertNodes = [];
        const controls = dialog => [...dialog.element.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]')]
            .filter(element => !element.disabled && element.tabIndex >= 0 && element.getClientRects().length && !element.closest('[inert]'));
        const focusFirst = () => (controls(active)[0] || active.element).focus({ preventScroll: true });
        const clearInert = () => {
            inertNodes.forEach(([element, value]) => { element.inert = value; });
            inertNodes = [];
        };
        const sync = () => {
            const next = dialogs.filter(dialog => !dialog.element.classList.contains('hidden') && dialog.element.getClientRects().length)
                .sort((a, b) => (parseInt(getComputedStyle(a.element).zIndex) || 0) - (parseInt(getComputedStyle(b.element).zIndex) || 0)).at(-1);
            if (next === active || (!next && !active)) return;
            const previous = active;
            active = null;
            clearInert();
            if (next) {
                if (!next.opener || previous?.element.classList.contains('hidden')) {
                    next.opener = previous?.opener || document.activeElement;
                }
                active = next;
                let branch = next.element;
                while (branch.parentElement) {
                    [...branch.parentElement.children].filter(sibling => sibling !== branch).forEach(sibling => {
                        inertNodes.push([sibling, sibling.inert]);
                        sibling.inert = true;
                    });
                    branch = branch.parentElement;
                    if (branch === document.body) break;
                }
                focusFirst();
            } else if (previous) {
                const target = previous.opener?.getClientRects().length ? previous.opener
                    : document.querySelector('.app-screen.active .app-title, .app-screen.active .app-logo');
                if (target) {
                    if (!target.matches('button, a, input, select, textarea')) target.tabIndex = -1;
                    target.focus({ preventScroll: true });
                }
                previous.opener = null;
            }
        };
        dialogs.forEach(dialog => {
            dialog.element.setAttribute('role', 'dialog');
            dialog.element.setAttribute('aria-modal', 'true');
            dialog.element.setAttribute('aria-label', dialog.label);
            dialog.element.tabIndex = -1;
            new MutationObserver(sync).observe(dialog.element, { attributes: true, attributeFilter: ['class'] });
        });
        document.addEventListener('keydown', event => {
            if (!active || event.isComposing) return;
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                active.close();
            } else if (event.key === 'Tab') {
                const items = controls(active);
                const first = items[0];
                const last = items.at(-1);
                if (!items.length || !active.element.contains(document.activeElement)
                    || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
                    event.preventDefault();
                    (event.shiftKey ? last : first || active.element)?.focus({ preventScroll: true });
                }
            }
        }, true);
        document.addEventListener('focusin', event => {
            if (active && !active.element.contains(event.target)) focusFirst();
        });
    }

    // DOM 캐싱
    cacheDomElements() {
        this.body = document.body;
        
        // 상단 컨트롤 
        this.btnModeWireframe = document.getElementById('btn-mode-wireframe');
        this.btnModeHifi = document.getElementById('btn-mode-hifi');
        this.btnThemeLight = document.getElementById('btn-theme-light');
        this.btnThemeDark = document.getElementById('btn-theme-dark');
        
        // 사이드 가이드 탭
        this.tabSpec = document.getElementById('tab-btn-spec');
        this.tabRules = document.getElementById('tab-btn-rules');
        this.tabFlows = document.getElementById('tab-btn-flows');
        
        this.paneSpec = document.getElementById('pane-spec');
        this.paneRules = document.getElementById('pane-rules');
        this.paneFlows = document.getElementById('pane-flows');

        // 홈 화면 요소
        this.btnStartSymptom = document.getElementById('btn-start-symptom');

        // 최근 진료 기록 편집 캐싱 (가족 프로필 연동으로 일괄 통합되어 사용 안 함)

        // 비대면 예약 진료 대상 및 가족 대리접수 관련 캐싱
        this.btnTargetSelf = document.getElementById('btn-target-self');
        this.btnTargetFamily = document.getElementById('btn-target-family');
        this.familyFormContainer = document.getElementById('family-form-container');
        this.inputFamilyName = document.getElementById('input-family-name');
        this.selectFamilyRelation = document.getElementById('select-family-relation');
        this.inputFamilyBirth = document.getElementById('input-family-birth');
        this.telecareSymptomInput = document.getElementById('booking-details-telecare-symptom-input');
        this.bookingTargetSelect = document.getElementById('booking-target-select');

        // 증상 분석 요소
        this.inputSymptom = document.getElementById('input-symptom');
        this.analysisProgress = document.getElementById('analysis-progress');
        this.stateDefault = document.getElementById('state-default');
        this.stateLoading = document.getElementById('state-loading');
        this.stateResult = document.getElementById('state-result');
        this.stateUnsupported = document.getElementById('state-unsupported');
        this.btnToHospitals = document.getElementById('btn-to-hospitals');
        
        // AI 분석 결과 디테일 신규
        this.resultRecommendDept = document.getElementById('result-recommend-dept');
        this.resultReasonText = document.getElementById('result-reason-text');
        this.resultDetailsCard = document.getElementById('result-details-card');

        // 병원 추천 및 예약 모달 신규
        this.selectedDeptLabel = document.getElementById('selected-dept-label');
        this.hospitalList = document.getElementById('hospital-list');
        this.simulatedMap = document.getElementById('simulated-map');
        this.bookingModalOverlay = document.getElementById('booking-modal-overlay');
        this.btnCloseBookingModal = document.getElementById('btn-close-booking-modal');
        this.btnOptTelecare = document.getElementById('btn-opt-telecare');
        this.btnOptInperson = document.getElementById('btn-opt-inperson');

        // 예약 상세 설정 모달 관련 캐싱
        this.bookingDetailsModal = document.getElementById('booking-details-modal');
        this.btnCloseBookingDetails = document.getElementById('btn-close-booking-details');
        this.bookingDetailsTypeBadge = document.getElementById('booking-details-type-badge');
        this.bookingDetailsHospName = document.getElementById('booking-details-hosp-name');
        this.bookingDetailsDocGrid = document.getElementById('booking-details-doc-grid');
        this.bookingDetailsDateRow = document.getElementById('booking-details-date-row');
        this.bookingDetailsTimeGrid = document.getElementById('booking-details-time-grid');
        this.btnSubmitBookingDetails = document.getElementById('btn-submit-booking-details');

        // 진료 진행 (Telecare/In-person) 요소 신규
        this.telecareScreenTitle = document.getElementById('telecare-screen-title');
        this.telecareStateEmpty = document.getElementById('telecare-state-empty');
        this.telecareStateBooked = document.getElementById('telecare-state-booked');
        this.flowTelecareWait = document.getElementById('flow-telecare-wait');
        this.flowInpersonTicket = document.getElementById('flow-inperson-ticket');
        this.btnTicketDirections = document.getElementById('btn-ticket-directions');
        this.directionsModal = document.getElementById('directions-modal');
        this.btnCloseDir = document.getElementById('btn-close-dir');
        this.btnConfirmVisit = document.getElementById('btn-confirm-visit');
        this.cancelConfirmModal = document.getElementById('cancel-confirm-modal');
        this.btnCancelClose = document.getElementById('btn-cancel-close');
        this.btnCancelConfirm = document.getElementById('btn-cancel-confirm');
        this.telecareStateActiveCall = document.getElementById('telecare-state-active-call');
        this.telecareStateInpersonActive = document.getElementById('telecare-state-inperson-active');
        this.btnCompleteInperson = document.getElementById('btn-complete-inperson');

        this.activeDocAvatar = document.getElementById('active-doc-avatar');
        this.activeDocHospital = document.getElementById('active-doc-hospital');
        this.activeDocName = document.getElementById('active-doc-name');
        this.activeDocStatus = document.getElementById('active-doc-status');
        
        this.btnStartVideo = document.getElementById('btn-start-video');
        this.btnHangupCall = document.getElementById('btn-hangup-call');
        this.callTimerDisplay = document.getElementById('call-timer-display');
        
        // 오늘의 진료 요약 신규 화면 요소
        this.summaryDiseaseName = document.getElementById('summary-disease-name');
        this.summaryConsultTypeBadge = document.getElementById('summary-consult-type-badge');
        this.summaryDiagnosisDesc = document.getElementById('summary-diagnosis-desc');
        this.summaryDosageMethod = document.getElementById('summary-dosage-method');
        this.summaryDosageWarning = document.getElementById('summary-dosage-warning');
        this.summaryRecoveryTime = document.getElementById('summary-recovery-time');
        
        this.rxSummaryDocName = document.getElementById('rx-summary-doc-name');
        this.rxSummaryIdText = document.getElementById('rx-summary-id-text');
        this.rxSummaryMedName = document.getElementById('rx-summary-med-name');
        this.btnViewRxDetail = document.getElementById('btn-view-rx-detail');
        this.btnCloseRxDetail = document.getElementById('btn-close-rx-detail');
        this.prescriptionDetailModal = document.getElementById('prescription-detail-modal');
        
        this.summaryDeliveryStatusText = document.getElementById('summary-delivery-status-text');
        this.summaryDeliveryTimeText = document.getElementById('summary-delivery-time-text');
        
        // 복약 안전 확인 요소 신규
        this.registeredDrugsContainer = document.getElementById('registered-drugs-container');
        this.btnShowAddDrug = document.getElementById('btn-show-add-drug');
        this.drugAddForm = document.getElementById('drug-add-form');
        this.selectPopularDrugs = document.getElementById('select-popular-drugs');
        this.btnSubmitAddDrug = document.getElementById('btn-submit-add-drug');
        this.inputCustomDrug = document.getElementById('input-custom-drug');
        this.btnSubmitCustomDrug = document.getElementById('btn-submit-custom-drug');
        
        this.aiSafetyResultBox = document.getElementById('ai-safety-result-box');
        this.safetyResultBadge = document.getElementById('safety-result-badge');
        this.safetyResultBodyText = document.getElementById('safety-result-body-text');
        
        // 복약 안전 확인 토글 요소
        this.btnToggleSafetyCheck = document.getElementById('btn-toggle-safety-check');
        this.safetyCheckCollapseContent = document.getElementById('safety-check-collapse-content');
        this.safetyChevron = document.getElementById('safety-chevron');

        // 마이케어 요소
        this.activeChartLabel = document.getElementById('active-chart-label');
        this.pillBp = document.getElementById('pill-bp');
        this.pillSteps = document.getElementById('pill-steps');
        this.mycareHistoryCount = document.getElementById('mycare-history-count');
        this.mycareRxCount = document.getElementById('mycare-rx-count');
        this.mycareDeliveryDesc = document.getElementById('mycare-delivery-desc');
        this.mycareDeliveryCard = document.getElementById('mycare-delivery-card');

        // 시뮬레이터 리셋
        this.btnResetSimulator = document.getElementById('btn-reset-simulator');

        // 맞춤 케어 가이드 요소
        this.btnGotoCareGuide = document.getElementById('btn-goto-care-guide');
        this.btnBackFromCareGuide = document.getElementById('btn-back-from-care-guide');
        this.btnConfirmCareGuide = document.getElementById('btn-confirm-care-guide');

        // 신규: 약물 상호작용 위험 경고 모달 요소
        this.safetyAlertModal = document.getElementById('safety-alert-modal');
        this.safetyAlertMessage = document.getElementById('safety-alert-message');
        this.btnCloseSafetyAlert = document.getElementById('btn-close-safety-alert');

        // 신규: 가족 프로필 선택에 따른 건강 카드 엘리먼트
        this.userAvatarPlaceholder = document.getElementById('user-avatar-placeholder');
        this.userNameTitle = document.getElementById('user-name-title');
        this.userHealthState = document.getElementById('user-health-state');
        this.userStepsVal = document.getElementById('user-steps-val');
        this.userBpVal = document.getElementById('user-bp-val');

        // 신규: 가족 프로필 선택 모달 요소
        this.familyProfileModal = document.getElementById('family-profile-modal');

        // 신규: 홈화면 최근 진료기록 연동 요소
        this.homeLogDate = document.getElementById('home-log-date');
        this.homeLogHospital = document.getElementById('home-log-hospital');
        this.homeLogDept = document.getElementById('home-log-dept');
        this.homeLogCardSecondary = document.getElementById('home-log-card-secondary');
        this.homeLogDateSecondary = document.getElementById('home-log-date-secondary');
        this.homeLogHospitalSecondary = document.getElementById('home-log-hospital-secondary');
        this.homeLogDeptSecondary = document.getElementById('home-log-dept-secondary');

        // 신규: 마이케어 설정 바텀시트
        this.settingsBottomSheet = document.getElementById('settings-bottom-sheet');
    }

    // 이벤트 리스너 바인딩
    bindEvents() {
        // 모드 전환
        this.btnModeWireframe?.addEventListener('click', () => this.switchMode('wireframe'));
        this.btnModeHifi?.addEventListener('click', () => this.switchMode('hifi'));

        // 색상 테마 전환
        this.btnThemeLight?.addEventListener('click', () => this.switchTheme('light'));
        this.btnThemeDark?.addEventListener('click', () => this.switchTheme('dark'));

        // 가이드 탭 전환
        this.tabSpec?.addEventListener('click', () => this.switchGuideTab('spec'));
        this.tabRules?.addEventListener('click', () => this.switchGuideTab('rules'));
        this.tabFlows?.addEventListener('click', () => this.switchGuideTab('flows'));

        // 홈 화면 인터랙션
        this.btnStartSymptom.addEventListener('click', () => this.navigateTo('symptom-check'));
        document.getElementById('btn-retry-symptom').addEventListener('click', () => {
            this.inputSymptom.value = '';
            this.stateUnsupported.classList.add('hidden');
            this.stateDefault.classList.remove('hidden');
            this.inputSymptom.focus();
        });
        document.getElementById('home-metric-icon-left')?.addEventListener('click', () => this.incrementHomeMetric('steps'));
        document.getElementById('home-metric-icon-right')?.addEventListener('click', () => this.incrementHomeMetric('water'));

        // 최근 진료 기록 실시간 수정 바인딩 (프로필 연동으로 통합되어 제거)

        // 비대면 진료 대상 선택 버튼 바인딩
        if (this.btnTargetSelf) {
            this.btnTargetSelf.addEventListener('click', (e) => {
                e.stopPropagation();
                this.currentState.bookingTarget = 'self';
                this.btnTargetSelf.classList.add('active');
                this.btnTargetFamily.classList.remove('active');
                
                // 스타일 업데이트
                this.btnTargetSelf.style.borderColor = 'var(--color-primary)';
                this.btnTargetSelf.style.background = 'var(--bg-card)';
                this.btnTargetSelf.style.color = 'var(--color-primary)';
                
                this.btnTargetFamily.style.borderColor = 'var(--border-color)';
                this.btnTargetFamily.style.background = 'var(--bg-dashboard)';
                this.btnTargetFamily.style.color = 'var(--text-secondary)';
                
                if (this.familyFormContainer) {
                    this.familyFormContainer.classList.add('hidden');
                }
            });
        }

        if (this.btnTargetFamily) {
            this.btnTargetFamily.addEventListener('click', (e) => {
                e.stopPropagation();
                this.currentState.bookingTarget = 'family';
                this.btnTargetFamily.classList.add('active');
                this.btnTargetSelf.classList.remove('active');
                
                // 스타일 업데이트
                this.btnTargetFamily.style.borderColor = 'var(--color-primary)';
                this.btnTargetFamily.style.background = 'var(--bg-card)';
                this.btnTargetFamily.style.color = 'var(--color-primary)';
                
                this.btnTargetSelf.style.borderColor = 'var(--border-color)';
                this.btnTargetSelf.style.background = 'var(--bg-dashboard)';
                this.btnTargetSelf.style.color = 'var(--text-secondary)';
                
                if (this.familyFormContainer) {
                    this.familyFormContainer.classList.remove('hidden');
                }
            });
        }



        this.inputSymptom.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.triggerSymptomAnalysis();
        });

        // 증상 태그 선택
        const tags = document.querySelectorAll('.tag-btn');
        tags.forEach(tag => {
            tag.addEventListener('click', (e) => {
                tags.forEach(t => t.classList.remove('active'));
                tag.classList.add('active');
                const symptom = tag.getAttribute('data-symptom');
                this.inputSymptom.value = symptom;
                this.triggerSymptomAnalysis(symptom);
            });
        });

        // 증상 분석완료 -> 병원 추천 페이지로
        this.btnToHospitals.addEventListener('click', () => this.navigateTo('hospital-pick'));

        // 신규: 응급 관련 액션 버튼 바인딩
        const btnEmergencyCall = document.getElementById('btn-emergency-call');
        if (btnEmergencyCall) {
            btnEmergencyCall.addEventListener('click', () => {
                showToast('시연 화면이라 실제 119로 연결되지 않아요.\n응급 상황이면 휴대폰으로 119에 직접 전화하세요.');
            });
        }
        document.getElementById('btn-emergency-room').addEventListener('click', () => {
            this.filterHospitals('응급의학과');
            this.navigateTo('hospital-pick');
        });
        // 03. 추천 병원 예약 모달 닫기
        if (this.btnCloseBookingModal) {
            this.btnCloseBookingModal.addEventListener('click', () => this.closeBookingModal());
        }
        if (this.btnOptTelecare) {
            this.btnOptTelecare.addEventListener('click', () => this.selectConsultationType('telecare'));
        }
        if (this.btnOptInperson) {
            this.btnOptInperson.addEventListener('click', () => this.selectConsultationType('inperson'));
        }

        // 03_1. 약물 위험 알림 모달 닫기 바인딩
        if (this.btnCloseSafetyAlert) {
            this.btnCloseSafetyAlert.addEventListener('click', () => {
                if (this.safetyAlertModal) {
                    this.safetyAlertModal.classList.add('hidden');
                }
            });
        }

        // 03_2. 신규 예약 상세 설정 모달 관련 이벤트 바인딩
        if (this.btnCloseBookingDetails) {
            this.btnCloseBookingDetails.addEventListener('click', () => this.closeBookingDetailsModal());
        }
        if (this.btnSubmitBookingDetails) {
            this.btnSubmitBookingDetails.addEventListener('click', () => this.submitBookingDetails());
            // 자판이 열린 채 누르면 입력칸 blur로 자판이 먼저 닫혀 버튼이 밀리고 눌림이 사라진다. 누르는 순간 포커스 이동을 막는다.
            this.btnSubmitBookingDetails.addEventListener('mousedown', (event) => event.preventDefault());
        }

        // 04. 대면 진료 길찾기 및 시뮬레이션 관련
        if (this.btnTicketDirections) {
            this.btnTicketDirections.addEventListener('click', () => this.toggleDirectionsModal(true));
        }
        if (this.btnCloseDir) {
            this.btnCloseDir.addEventListener('click', () => this.toggleDirectionsModal(false));
        }
        if (this.btnCancelClose) {
            this.btnCancelClose.addEventListener('click', () => this.toggleCancelConfirmModal(false));
        }
        if (this.btnCancelConfirm) {
            this.btnCancelConfirm.addEventListener('click', () => this.executeBookingCancellation());
        }
        if (this.btnConfirmVisit) {
            this.btnConfirmVisit.addEventListener('click', () => this.confirmInpersonVisit());
        }
        if (this.btnCompleteInperson) {
            this.btnCompleteInperson.addEventListener('click', () => this.completeInpersonConsultation());
        }
        if (this.btnViewRxDetail) {
            this.btnViewRxDetail.addEventListener('click', () => this.togglePrescriptionDetailModal(true));
        }
        if (this.btnCloseRxDetail) {
            this.btnCloseRxDetail.addEventListener('click', () => this.togglePrescriptionDetailModal(false));
        }

        // 비대면 화상 진료 개시 및 끊기
        if (this.btnStartVideo) {
            this.btnStartVideo.addEventListener('click', () => this.startTelecareConsultation());
        }
        if (this.btnHangupCall) {
            this.btnHangupCall.addEventListener('click', () => this.endTelecareConsultation(true));
        }

        // 맞춤 케어 가이드 이벤트 바인딩
        if (this.btnGotoCareGuide) {
            this.btnGotoCareGuide.addEventListener('click', () => {
                this.navigateTo('custom-care-guide');
            });
        }
        if (this.btnBackFromCareGuide) {
            this.btnBackFromCareGuide.addEventListener('click', () => {
                this.navigateTo('treatment-summary');
            });
        }
        if (this.btnConfirmCareGuide) {
            this.btnConfirmCareGuide.addEventListener('click', () => {
                this.navigateTo('home');
            });
        }

        // 07. 복약 안전 확인 인터랙션
        if (this.btnToggleSafetyCheck && this.safetyCheckCollapseContent) {
            this.btnToggleSafetyCheck.parentElement.insertBefore(this.safetyCheckCollapseContent, this.btnToggleSafetyCheck.nextSibling);
            this.btnToggleSafetyCheck.addEventListener('click', () => {
                const isHidden = this.safetyCheckCollapseContent.classList.toggle('hidden');
                this.btnToggleSafetyCheck.setAttribute('aria-expanded', String(!isHidden));
                if (this.safetyChevron) {
                    if (isHidden) {
                        this.safetyChevron.style.transform = 'rotate(0deg)';
                    } else {
                        this.safetyChevron.style.transform = 'rotate(90deg)';
                    }
                }
            });
        }

        this.btnShowAddDrug.addEventListener('click', () => {
            this.drugAddForm.classList.toggle('hidden');
        });
        this.btnSubmitAddDrug.addEventListener('click', () => {
            const val = this.selectPopularDrugs.value;
            if (val) {
                this.addDrug(val);
                this.selectPopularDrugs.value = '';
            }
        });
        this.btnSubmitCustomDrug.addEventListener('click', () => {
            const val = this.inputCustomDrug.value.trim();
            if (val) {
                this.addDrug(val);
                this.inputCustomDrug.value = '';
            }
        });
        this.inputCustomDrug.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const val = this.inputCustomDrug.value.trim();
                if (val) {
                    this.addDrug(val);
                    this.inputCustomDrug.value = '';
                }
            }
        });

        // 마이케어 차트 피벗 전환
        this.pillBp.addEventListener('click', () => this.switchChartMetric('bp'));
        this.pillSteps.addEventListener('click', () => this.switchChartMetric('steps'));

        // 마이케어 배송 카드 클릭 액션
        if (this.mycareDeliveryCard) {
            this.mycareDeliveryCard.addEventListener('click', () => {
                if (this.currentState.prescriptionUnlocked) {
                    this.navigateTo('treatment-summary');
                } else {
                    showToast('진료 완료 및 처방 내역이 없습니다.');
                }
            });
        }

        // 상태 리셋
        this.btnResetSimulator?.addEventListener('click', () => this.resetSimulator());

        // 병원 추천 정렬 필터 변경 바인딩
        const filterSelect = document.querySelector('.filter-select');
        if (filterSelect) {
            filterSelect.addEventListener('change', (e) => {
                this.sortHospitals(e.target.value);
            });
        }
    }

    // 모드 스위처 (와이어프레임 vs 고해상도)
    switchMode(targetMode) {
        this.currentState.mode = targetMode;
        if (targetMode === 'wireframe') {
            this.body.classList.remove('mode-hifi');
            this.body.classList.add('mode-wireframe');
            this.btnModeWireframe.classList.add('active');
            this.btnModeHifi.classList.remove('active');
        } else {
            this.body.classList.remove('mode-wireframe');
            this.body.classList.add('mode-hifi');
            this.btnModeHifi.classList.add('active');
            this.btnModeWireframe.classList.remove('active');
        }
        this.updateSidebarSpecs(this.currentState.activeScreen);
        this.drawChart(); // 테마 교체에 따라 그래프 갱신
    }

    // 테마 스위처 (라이트 vs 다크)
    switchTheme(targetTheme) {
        this.currentState.theme = targetTheme;
        if (targetTheme === 'dark') {
            this.body.classList.remove('theme-light');
            this.body.classList.add('theme-dark');
            this.btnThemeDark.classList.add('active');
            this.btnThemeLight.classList.remove('active');
        } else {
            this.body.classList.remove('theme-dark');
            this.body.classList.add('theme-light');
            this.btnThemeLight.classList.add('active');
            this.btnThemeDark.classList.remove('active');
        }
        this.drawChart(); // 테마 교체에 따라 그래프 갱신
    }

    // 가이드 사이드바 탭 스위처
    switchGuideTab(tabName) {
        const tabs = [this.tabSpec, this.tabRules, this.tabFlows];
        const panes = [this.paneSpec, this.paneRules, this.paneFlows];
        
        tabs.forEach(t => t.classList.remove('active'));
        panes.forEach(p => p.classList.remove('active'));

        if (tabName === 'spec') {
            this.tabSpec.classList.add('active');
            this.paneSpec.classList.add('active');
        } else if (tabName === 'rules') {
            this.tabRules.classList.add('active');
            this.paneRules.classList.add('active');
        } else if (tabName === 'flows') {
            this.tabFlows.classList.add('active');
            this.paneFlows.classList.add('active');
        }
    }

    handleTelecareNavClick() {
        this.navigateTo('telecare');
        this.updateTelecareScreen();
    }

    // 모바일 폰 스크린 라우터 및 상태 관리
    navigateTo(screenId) {
        if (this.currentState.analyzing) return; // 분석 진행중엔 이동 불가
        if (screenId === 'treatment-summary' && !this.recordView && this.currentState.prescriptionUnlocked
            && this.currentState.bookedFamilyMember && this.currentState.bookedFamilyMember !== this.currentState.activeFamilyMember) {
            this.switchProfile(this.currentState.bookedFamilyMember);
        }

        // 활성 알림 토스트 즉시 삭제 (다른 화면으로 이동 시 제거)
        const toast = document.querySelector('.health-notification-toast');
        if (toast) {
            toast.remove();
        }
        
        // 리뷰 모달 닫기
        this.closeReviewsModal();

        // 길찾기 모달 닫기
        this.toggleDirectionsModal(false);

        // 기록 보기는 요약 화면과 그 케어 가이드 사이에서만 유지한다.
        if (this.recordView) {
            const stay = (screenId === 'custom-care-guide')
                || (screenId === 'treatment-summary' && (this.enteringRecordView || ['custom-care-guide', 'treatment-summary'].includes(this.currentState.activeScreen)));
            if (!stay) this.exitRecordView();
        }

        this.currentState.activeScreen = screenId;

        // 부모 시뮬레이터 컨테이너 스크롤 틀어짐 보정 (튀어 나가는 버그 방지)
        const screenContainer = document.getElementById('phone-screen-container');
        if (screenContainer) {
            screenContainer.scrollTop = 0;
            screenContainer.scrollLeft = 0;
        }

        // 1. 모든 모바일 스크린 숨기기 및 활성 스크린 노출
        const screens = document.querySelectorAll('.app-screen');
        screens.forEach(s => s.classList.remove('active'));
        
        const targetScreen = document.getElementById(`screen-${screenId}`);
        if (targetScreen) {
            targetScreen.classList.add('active');
            targetScreen.scrollTop = 0; // 스크롤 초기화
        }

        if (screenId === 'custom-care-guide') {
            this.guideDefaults ||= [...document.querySelectorAll('#screen-custom-care-guide .card p, #care-guide-condition-title, #screen-custom-care-guide .guide-section-title')]
                .map(el => ({ el, html: el.innerHTML }));
            this.guideDefaults.forEach(({ el, html }) => { el.innerHTML = html; });
            const record = this.recordView?.item;
            const disease = (record ? (record.diagDisease || record.disease) : this.currentState.analyzedDisease) || '';
            const dept = (record ? record.dept : this.currentState.analyzedDept) || '';
            const symptomInput = record ? '' : (this.currentState.symptomInput || '');
            const isConjunctivitis = disease.includes('결막염') || disease.includes('결막') || dept.includes('안과') || /눈|충혈|간지|시력/.test(symptomInput);
            if (disease.includes('심장병') || disease.includes('심장판막증')) {
                const title = document.getElementById('care-guide-condition-title');
                const intro = document.querySelector('#screen-custom-care-guide .screen-content > .card p');
                const careTitles = document.querySelectorAll('#screen-custom-care-guide .guide-section-title');
                if (title) title.innerText = '심장병 환자를 위한 케어 가이드';
                if (intro) intro.innerText = '심장 건강을 지키기 위해 규칙적인 복약과 혈압·맥박 관리가 중요합니다.';
                if (careTitles[1]) careTitles[1].innerText = '관리법';
                const details = [
                    '- 처방받은 심장약은 정해진 시간에 복용하기<br>- 혈압과 맥박을 매일 같은 시간에 확인하기',
                    '- 짠 음식과 과도한 카페인 줄이기<br>- 무리하지 않는 가벼운 유산소 운동 유지하기',
                    '- 흡연과 과도한 음주 금지<br>- 정기적인 심전도·심장 초음파 검사 받기',
                    '- 가슴 통증, 호흡 곤란, 식은땀이 나타나면 즉시 119 요청<br>- 증상이 지속되면 지체하지 말고 응급실 방문'
                ];
                document.querySelectorAll('#screen-custom-care-guide .screen-content .card p').forEach((el, index) => {
                    if (index > 0 && details[index - 1]) el.innerHTML = details[index - 1];
                });
            } else if (isConjunctivitis) {
                const title = document.getElementById('care-guide-condition-title');
                const intro = document.querySelector('#screen-custom-care-guide .screen-content > .card p');
                const careTitles = document.querySelectorAll('#screen-custom-care-guide .guide-section-title');
                if (title) title.innerText = '결막염 환자를 위한 케어 가이드';
                if (intro) intro.innerText = '눈의 결막에 염증이 생긴 상태로, 눈을 비비지 않고 청결하게 관리하는 것이 중요합니다.';
                if (careTitles[1]) careTitles[1].innerText = '관리법';
                const details = [
                    '- 손을 깨끗이 씻고 눈을 만지지 않기<br>- 수건과 베개를 다른 사람과 함께 사용하지 않기',
                    '- 온찜질 또는 냉찜질로 눈의 피로와 충혈 완화<br>- 처방받은 안약은 안내된 방법대로 사용하기',
                    '- 눈 비비기와 콘택트렌즈 착용 금지<br>- 수건과 화장품을 다른 사람과 함께 사용하지 않기',
                    '- 시야가 흐려지거나 심한 통증이 발생<br>- 눈부심이나 시력 저하가 지속되면 즉시 병원 방문'
                ];
                document.querySelectorAll('#screen-custom-care-guide .screen-content .card p').forEach((el, index) => {
                    if (index > 0 && details[index - 1]) el.innerHTML = details[index - 1];
                });
            } else if (disease.includes('비염')) {
                const title = document.getElementById('care-guide-condition-title');
                const intro = document.querySelector('#screen-custom-care-guide .screen-content > .card p');
                const careTitles = document.querySelectorAll('#screen-custom-care-guide .guide-section-title');
                if (title) title.innerText = '알레르기성 비염 환자를 위한 케어 가이드';
                if (intro) intro.innerText = '알레르기 반응으로 코 점막이 붓고 콧물·재채기·코막힘이 생길 수 있어 알레르기 유발 요인을 줄이는 것이 중요합니다.';
                if (careTitles[1]) careTitles[1].innerText = '관리법';
                const details = [
                    '- 처방받은 비염약은 정해진 시간에 복용하기<br>- 외출 후 손과 얼굴을 씻고 코를 깨끗하게 관리하기',
                    '- 실내 먼지와 집먼지진드기 줄이기<br>- 환기 후 침구를 자주 세탁하기',
                    '- 알레르기 유발 물질과 담배 연기 피하기<br>- 증상이 심할 때 코를 세게 풀지 않기',
                    '- 호흡 곤란, 얼굴 부종 또는 고열이 동반되면 즉시 진료받기<br>- 증상이 지속되면 이비인후과 방문'
                ];
                document.querySelectorAll('#screen-custom-care-guide .screen-content .card p').forEach((el, index) => {
                    if (index > 0 && details[index - 1]) el.innerHTML = details[index - 1];
                });
            } else if (disease.includes('고혈압') || disease.includes('혈압')) {
                const title = document.getElementById('care-guide-condition-title');
                const intro = document.querySelector('#screen-custom-care-guide .screen-content > .card p');
                const careTitles = document.querySelectorAll('#screen-custom-care-guide .guide-section-title');
                if (title) title.innerText = '고혈압 환자를 위한 케어 가이드';
                if (intro) intro.innerText = '혈압을 꾸준히 확인하고 저염식과 규칙적인 생활로 목표 혈압을 유지하는 것이 중요합니다.';
                if (careTitles[1]) careTitles[1].innerText = '관리법';
                const details = [
                    '- 매일 같은 시간에 혈압 측정하기<br>- 처방받은 혈압약은 정해진 시간에 복용하기',
                    '- 짠 음식과 가공식품 줄이기<br>- 적정 체중을 유지하고 가벼운 운동하기',
                    '- 흡연과 과도한 음주 피하기<br>- 카페인 섭취를 줄이고 충분히 휴식하기',
                    '- 심한 두통, 어지럼증, 흉통이 나타나면 즉시 진료받기<br>- 혈압이 계속 높으면 의료진에게 상담하기'
                ];
                document.querySelectorAll('#screen-custom-care-guide .screen-content .card p').forEach((el, index) => {
                    if (index > 0 && details[index - 1]) el.innerHTML = details[index - 1];
                });
            } else if (disease.includes('협심증') || disease.includes('심근') || dept.includes('순환기')) {
                const title = document.getElementById('care-guide-condition-title');
                const intro = document.querySelector('#screen-custom-care-guide .screen-content > .card p');
                const careTitles = document.querySelectorAll('#screen-custom-care-guide .guide-section-title');
                if (title) title.innerText = '협심증 환자를 위한 케어 가이드';
                if (intro) intro.innerText = '심장 근육으로의 혈류 공급이 일시적으로 부족해진 상태로, 무리한 활동을 피하고 안정을 취하며 처방 약물을 복용하는 것이 중요합니다.';
                if (careTitles[1]) careTitles[1].innerText = '관리법';
                const details = [
                    '- 무거운 물건 들기, 갑작스러운 격렬한 운동 피하기<br>- 저염식 및 저지방 식단으로 혈관 건강 관리',
                    '- 혈압과 맥박을 주기적으로 확인하기<br>- 처방받은 혈관 확장제 및 약물 정해진 시간에 복용하기',
                    '- 흡연과 과도한 음주 금지<br>- 과식과 무리한 운동, 과로 피하기<br>- 기름진 음식과 고나트륨 식사 자제',
                    '- 가슴 통증이 5분 이상 지속<br>- 호흡 곤란, 식은땀, 어지러움 증상이 동반될 때'
                ];
                document.querySelectorAll('#screen-custom-care-guide .screen-content .card p').forEach((el, index) => {
                    if (index > 0 && details[index - 1]) el.innerHTML = details[index - 1];
                });
            } else if (disease.includes('역류성') || disease.includes('식도염')) {
                const title = document.getElementById('care-guide-condition-title');
                const intro = document.querySelector('#screen-custom-care-guide .screen-content > .card p');
                const careTitles = document.querySelectorAll('#screen-custom-care-guide .guide-section-title');
                if (title) title.innerText = '역류성 식도염 환자를 위한 케어 가이드';
                if (intro) intro.innerText = '위산이나 위 내용물이 식도로 자주 역류해 속쓰림과 목 이물감이 생기는 상태입니다. 식습관을 조절하고 식후 바로 눕지 않는 것이 중요합니다.';
                if (careTitles[1]) careTitles[1].innerText = '관리법';
                const details = [
                    '- 식사는 조금씩 천천히 하고 과식을 피하기<br>- 식후 2~3시간은 눕지 않고 가볍게 움직이기',
                    '- 미지근한 물을 자주 마시기<br>- 처방받은 위산 억제제는 정해진 시간에 복용하기',
                    '- 커피·탄산음료·매운 음식과 기름진 음식 피하기<br>- 흡연과 과도한 음주 금지',
                    '- 가슴 통증이나 삼키기 어려운 증상이 지속<br>- 검은 변, 피를 토하는 증상이 나타나면 즉시 병원 방문'
                ];
                document.querySelectorAll('#screen-custom-care-guide .screen-content .card p').forEach((el, index) => {
                    if (index > 0 && details[index - 1]) el.innerHTML = details[index - 1];
                });
            } else if (disease.includes('두통') || disease.includes('이석증') || dept.includes('신경과')) {
                const title = document.getElementById('care-guide-condition-title');
                const intro = document.querySelector('#screen-custom-care-guide .screen-content > .card p');
                const careTitles = document.querySelectorAll('#screen-custom-care-guide .guide-section-title');
                if (title) title.innerText = '두통·이석증 환자를 위한 케어 가이드';
                if (intro) intro.innerText = '긴장성 두통이나 귀 속 전정기관의 이상으로 머리가 아프거나 어지럼증이 생길 수 있습니다. 충분히 쉬고 갑작스러운 움직임을 피하는 것이 중요합니다.';
                if (careTitles[1]) careTitles[1].innerText = '관리법';
                const details = [
                    '- 소음과 빛이 적은 편안한 환경에서 충분히 휴식하기<br>- 머리를 갑자기 돌리거나 일어나는 동작 피하기',
                    '- 미지근한 물을 자주 마시기<br>- 처방받은 진통제·어지럼증 약은 정해진 시간에 복용하기',
                    '- 과도한 카페인과 음주 피하기<br>- 운전이나 높은 곳 작업 등 어지럼증에 위험한 행동 금지',
                    '- 갑작스러운 심한 두통이나 한쪽 마비가 발생<br>- 걷기 힘들 정도의 어지럼, 말이 어눌해지는 증상이 나타나면 즉시 병원 방문'
                ];
                document.querySelectorAll('#screen-custom-care-guide .screen-content .card p').forEach((el, index) => {
                    if (index > 0 && details[index - 1]) el.innerHTML = details[index - 1];
                });
            } else if (disease.includes('관절염') || dept.includes('정형외과')) {
                // 케어픽105: 엄마 '퇴행성 관절염' 기록에서 편도염 가이드가 나오던 문제
                const title = document.getElementById('care-guide-condition-title');
                const intro = document.querySelector('#screen-custom-care-guide .screen-content > .card p');
                const careTitles = document.querySelectorAll('#screen-custom-care-guide .guide-section-title');
                if (title) title.innerText = '퇴행성 관절염 환자를 위한 케어 가이드';
                if (intro) intro.innerText = '관절 연골이 닳아 무릎 통증과 뻣뻣함이 생기는 상태입니다. 관절에 무리를 줄이고 주변 근력을 꾸준히 기르는 것이 중요합니다.';
                if (careTitles[1]) careTitles[1].innerText = '관리법';
                const details = [
                    '- 처방받은 약은 정해진 시간에 식후 복용하기<br>- 오래 서 있거나 쪼그려 앉는 자세 줄이기',
                    '- 걷기·실내 자전거처럼 무릎에 부담이 적은 운동하기<br>- 뻣뻣할 때는 의료진 안내에 따라 온찜질하기',
                    '- 계단 오르내리기와 무거운 물건 들기 줄이기<br>- 통증을 참고 무리하게 운동하지 않기',
                    '- 무릎이 붓고 뜨거워지거나 열이 동반되면 진료받기<br>- 갑자기 체중을 싣기 어려울 만큼 아프면 즉시 병원 방문'
                ];
                document.querySelectorAll('#screen-custom-care-guide .screen-content .card p').forEach((el, index) => {
                    if (index > 0 && details[index - 1]) el.innerHTML = details[index - 1];
                });
            }
        }

        const navItems = document.querySelectorAll('.nav-item');
        navItems.forEach(n => n.classList.remove('active'));
        
        const targetNav = document.getElementById(`nav-${screenId}`);
        if (targetNav) targetNav.classList.add('active');

        // 3. 우측 컨트롤러 플로우 버튼 하이라이팅
        const flowBtns = document.querySelectorAll('.flow-step-btn');
        flowBtns.forEach(b => b.classList.remove('active'));
        
        const targetFlowBtn = document.getElementById(`flow-btn-${screenId}`);
        if (targetFlowBtn) targetFlowBtn.classList.add('active');

        // 4. 사이드바 스펙 내용 및 평가 데이터 자동 업데이트
        this.updateSidebarSpecs(screenId);

        // 5. 마이 케어인 경우 캔버스 딜레이 렌더링
        if (screenId === 'my-care') {
            setTimeout(() => this.drawChart(), 100);
        }

        // 병원찾기 화면인 경우 지도 크기 갱신 보정 (Leaflet 회색 화면 방지)
        if (screenId === 'hospital-pick' && this.map) {
            setTimeout(() => {
                if (this.mapEngine === 'leaflet') {
                    this.map.invalidateSize();
                } else if (this.mapEngine === 'naver' && typeof naver !== 'undefined') {
                    window.dispatchEvent(new Event('resize'));
                }
            }, 200);
        }
    }

    // 사이드바 사양서 문서 동적 렌더링
    updateSidebarSpecs(screenId) {
        if (!document.getElementById('spec-num')) return;
        const spec = this.screenSpecs[screenId];
        if (!spec) return;

        // 스펙 개요 업데이트
        document.getElementById('spec-num').innerText = spec.num;
        document.getElementById('spec-title').innerText = spec.title;
        document.getElementById('spec-desc').innerText = spec.desc;

        // 핵심 구성 요소 리스트 드로잉
        const elementsList = document.getElementById('spec-elements-list');
        elementsList.innerHTML = '';
        spec.elements.forEach(item => {
            const li = document.createElement('li');
            li.innerHTML = item;
            elementsList.appendChild(li);
        });

        // 3대 원칙 평가 영역 텍스트 동적 변경
        document.getElementById('rule-1-eval').innerHTML = `<strong>현재 화면 적용:</strong> ${spec.rule1}`;
        document.getElementById('rule-2-eval').innerHTML = `<strong>현재 화면 적용:</strong> ${spec.rule2}`;
        document.getElementById('rule-3-eval').innerHTML = `<strong>현재 화면 적용:</strong> ${spec.rule3}`;

        // 조작 도움말(힌트) 렌더링
        document.getElementById('spec-interactive-hint').innerHTML = spec.hint;
    }

    // 증상별 진료과 안내 수행
    triggerSymptomAnalysis(customSymptom = null) {
        if (this.currentState.analyzing) return;
        const text = customSymptom || this.inputSymptom.value.trim();
        if (!text) {
            showToast('증상을 입력하거나 자주 찾는 증상을 골라 주세요.');
            return;
        }

        this.currentState.analyzing = true;
        this.currentState.symptomInput = text;

        // 로딩 화면으로 전환
        this.stateDefault.classList.add('hidden');
        this.stateResult.classList.add('hidden');
        this.stateUnsupported.classList.add('hidden');
        this.stateLoading.classList.remove('hidden');

        // 프로그레스 바 충전 시뮬레이션
        let progress = 0;
        this.analysisProgress.style.width = '0%';
        
        const interval = setInterval(() => {
            progress += 10;
            this.analysisProgress.style.width = `${progress}%`;
            
            if (progress >= 100) {
                clearInterval(interval);
                this.finishSymptomAnalysis(text);
            }
        }, 120);
    }

    matchSymptom(symptom) {
        let danger = '낮음';
        let score = 30;
        let dept = '이비인후과';
        let disease = '급성 편도염';
        let prob = '82%';
        let reason = symptom === '기침 및 발열, 목 부음'
            ? COUGH_AND_THROAT_REASON
            : '입력한 증상을 기준으로 이비인후과를 안내하는 시연이에요.';

        // shortcut: 정해진 키워드만 구분하는 시연용이며, 실제 서비스에서는 검증된 분류 체계로 교체한다.
        if ((symptom.includes('흉통') || symptom.includes('가슴') || symptom.includes('심장')) && symptom.includes('식은땀') && (symptom.includes('저림') || symptom.includes('팔') || symptom.includes('왼쪽') || symptom.includes('왼팔'))) {
            danger = '응급';
            score = 98;
            dept = '응급의학과';
            disease = '심근경색 등 응급 질환';
            prob = '95%';
            reason = '가슴 통증과 식은땀, 왼팔 저림이 함께 있으면 심근경색일 수 있어요. 지금 바로 119에 전화하거나 응급실로 가세요.';
        } else if (symptom.includes('가슴') || symptom.includes('심장') || symptom.includes('숨') || symptom.includes('압박')) {
            danger = '긴급';
            score = 85;
            dept = '순환기내과';
            disease = '협심증 등 심장 질환';
            prob = '78%';
            reason = '가슴을 쥐어짜는 듯한 통증은 심장 질환의 신호일 수 있어요. 오늘 안에 순환기내과 진료를 받으세요.';
        } else if (symptom.includes('두통') || symptom.includes('머리') || symptom.includes('어지')) {
            danger = '보통';
            score = 55;
            dept = '신경과';
            disease = '긴장성 두통 / 이석증';
            prob = '70%';
            reason = '두통과 어지럼이 이어지면 스트레스 외에 다른 원인이 있을 수 있어요. 신경과에서 확인해 보세요.';
        } else if (/복통|윗배|아랫배|명치|소화|속\s*쓰|체했|체한|배(?:가)?\s*(?:아|통증|불편)|구토/.test(symptom)) {
            danger = '보통';
            score = 50;
            dept = '소화기내과';
            disease = '역류성 식도염 / 급성 위염';
            prob = '75%';
            reason = symptom === '윗배 통증 및 구토'
                ? '윗배 통증과 구토가 함께 입력되어 소화기내과를 안내해요.'
                : '입력한 증상을 기준으로 소화기내과를 안내하는 시연이에요.';
        } else if (symptom.includes('눈') || symptom.includes('충혈') || symptom.includes('시력')) {
            danger = '보통';
            score = 45;
            dept = '안과';
            disease = '결막염';
            prob = '90%';
            reason = '눈 충혈과 가려움은 결막염에서 흔한 증상이에요. 가까운 안과에서 확인해 보세요.';
        } else if (!/기침|인후|발열|미열|콧물|코막힘|목(?:이)?\s*(?:통증|부|아|따|불편)|열(?:이)?\s*(?:나|있)/.test(symptom)) {
            return null;
        }

        return { analyzedDept: dept, analyzedDanger: danger, analyzedDangerScore: score,
            analyzedDisease: disease, analyzedDiseaseProb: prob, analyzedReason: reason };
    }

    finishSymptomAnalysis(symptom) {
        this.currentState.analyzing = false;
        const result = this.matchSymptom(symptom);
        if (!result) {
            Object.assign(this.currentState, {
                analyzedDept: '', analyzedDisease: '', analyzedDiseaseProb: '',
                analyzedDanger: '', analyzedDangerScore: 0, analyzedReason: ''
            });
            this.selectedDeptLabel.innerText = '';
            this.stateDefault.classList.add('hidden');
            this.stateLoading.classList.add('hidden');
            this.stateResult.classList.add('hidden');
            this.stateUnsupported.classList.remove('hidden');
            return;
        }
        const { analyzedDept: dept, analyzedDanger: danger,
            analyzedReason: reason } = result;

        // 상태 반영
        Object.assign(this.currentState, result);

        // UI 갱신
        this.selectedDeptLabel.innerText = dept;
        
        if (this.resultRecommendDept) this.resultRecommendDept.innerText = dept;
        if (this.resultReasonText) this.resultReasonText.innerText = reason;

        // AI 맞춤 케어 가이드 텍스트 데이터 세팅
        this.updateCareGuideUI();

        // 응급도 배지 및 컬러 도트 처리
        const urgencyDot = document.getElementById('result-urgency-dot');
        const urgencyText = document.getElementById('result-urgency-text');
        
        if (urgencyText) urgencyText.innerText = danger;
        if (urgencyDot) {
            if (danger === '응급' || danger === '긴급') urgencyDot.style.background = 'var(--color-danger-high)';
            else if (danger === '보통' || danger === '주의') urgencyDot.style.background = 'var(--color-danger-medium)';
            else urgencyDot.style.background = 'var(--color-danger-low)';
        }

        if (this.resultDetailsCard) {
            this.resultDetailsCard.className = 'card result-details-card'; // Reset
            if (this.currentState.mode === 'wireframe') {
                this.resultDetailsCard.style.background = '#fff';
                this.resultDetailsCard.style.border = '2px solid #000';
            } else {
                if (danger === '응급' || danger === '긴급') {
                    this.resultDetailsCard.style.background = '#fff5f5';
                    this.resultDetailsCard.style.borderColor = 'var(--color-danger-high)';
                } else if (danger === '보통' || danger === '주의') {
                    this.resultDetailsCard.style.background = 'var(--bg-card)';
                    this.resultDetailsCard.style.borderColor = '';
                } else {
                    this.resultDetailsCard.style.background = 'var(--bg-card)';
                    this.resultDetailsCard.style.borderColor = '';
                }
            }
        }

        // 결과 영역 표시
        this.stateDefault.classList.add('hidden');
        this.stateUnsupported.classList.add('hidden');
        this.stateLoading.classList.add('hidden');
        this.stateResult.classList.remove('hidden');

        // 응급 여부에 따른 CTA 버튼 제어
        const btnToHospitals = document.getElementById('btn-to-hospitals');
        const emergencyCtaContainer = document.getElementById('emergency-cta-container');
        
        if (danger === '응급') {
            if (btnToHospitals) btnToHospitals.classList.add('hidden');
            if (emergencyCtaContainer) emergencyCtaContainer.classList.remove('hidden');
        } else {
            if (btnToHospitals) btnToHospitals.classList.remove('hidden');
            if (emergencyCtaContainer) emergencyCtaContainer.classList.add('hidden');
        }

        // 매칭된 진료과 기준으로 병원 추천 목록 필터링 시뮬레이션
        this.filterHospitals(dept);

    }

    // 추천 병원 필터링 및 동적 맵 마커 활성화
    filterHospitals(department) {
        this.selectedDeptLabel.innerText = department;
        
        const clinicNames = {
            '이비인후과': ['하트서울이비인후과의원', '연세이비인후과의원', '튼튼이비인후과의원'],
            '안과': ['하트서울안과의원', '연세안과의원', '튼튼안과의원'],
            '신경과': ['하트서울신경과의원', '연세신경과의원', '튼튼신경과의원'],
            '순환기내과': ['하트서울내과의원', '연세내과의원', '튼튼종합내과'],
            '소화기내과': ['하트서울내과의원', '연세내과의원', '튼튼종합내과'],
            '응급의학과': ['서울성모종합병원 응급의료센터', '강북삼성병원 응급실', '서울의료원 응급실']
        };
        const names = clinicNames[department] || ['하트서울가정의학과의원', '연세가정의학과의원', '튼튼가정의학과의원'];
        const emergency = department === '응급의학과';
        this.hospitalsDb.forEach((hospital, index) => {
            hospital.name = names[index];
            hospital.dept = department;
            hospital.tag = emergency ? '24시간 응급 진료 · 시연용 예시' : `${department} 진료 · 시연용 예시`;
            hospital.waitTime = emergency ? '대기 없음' : ['2분', '7분', '5분'][index];
            hospital.estimatedFee = emergency ? '응급의료수가 적용' : ['5,200원', '4,800원', '5,000원'][index];
            hospital.doctors = hospital.doctors.map((doc, docIndex) => ({ ...doc,
                desc: `${department} 전문의 (${docIndex === 0 ? '대표원장' : '부원장'})` }));
            hospital.docName = `${hospital.doctors[0].name} (${hospital.doctors[0].desc})`;
            hospital.reviewsList.forEach((review, reviewIndex) => {
                review.content = [`${department} 진료 안내를 이해하기 쉬웠어요.`, '예약 과정과 대기 안내가 편리했어요.', '궁금한 점을 차분하게 설명해 주셨어요.'][reviewIndex];
            });
        });
        
        // 정렬에 따라 UI 재생성
        this.renderHospitalCards();
    }

    // 병원 카드 및 마커 인터랙티브 클릭 선택
    selectHospital(index) {
        const cards = this.hospitalList.querySelectorAll('.hospital-card');
        cards.forEach(c => c.classList.remove('active'));
        
        const targetCard = document.getElementById(`hosp-${index}`);
        if (targetCard) targetCard.classList.add('active');

        // 실제 지도 연동 시 해당 마커로 맵 이동 및 활성화 연동
        const hosp = this.hospitalsDb[index];
        if (this.map && hosp) {
            if (this.mapEngine === 'leaflet') {
                this.map.panTo([hosp.lat, hosp.lng]);
            } else if (this.mapEngine === 'naver' && typeof naver !== 'undefined') {
                this.map.panTo(new naver.maps.LatLng(hosp.lat, hosp.lng));
            }
        }

        // 오프라인 모크 맵인 경우 SVG 마커 클래스/불투명도 활성화 상태 연동
        if (this.mapEngine === 'mock') {
            const markerA = document.getElementById('marker-a');
            const markerB = document.getElementById('marker-b');
            if (markerA && markerB) {
                markerA.setAttribute('fill-opacity', index === 0 ? '1' : '0.5');
                markerB.setAttribute('fill-opacity', index === 1 ? '1' : '0.5');
                markerA.setAttribute('class', index === 0 ? 'map-marker active' : 'map-marker');
                markerB.setAttribute('class', index === 1 ? 'map-marker active' : 'map-marker');
            }
        }

        this.currentState.selectedHospitalIndex = index;
    }

    toggleHospitalFavorite(index, button) {
        const hospital = this.hospitalsDb[index];
        if (!hospital) return;

        /* const bookingTitle = this.bookingDetailsModal
            ? this.bookingDetailsModal.querySelector('.modal-header h3')
            : null;
        if (bookingTitle) bookingTitle.innerText = type === 'telecare' ? '비대면 진료 접수' : '진료 예약 설정';
        if (this.btnSubmitBookingDetails) {
            this.btnSubmitBookingDetails.innerText = type === 'telecare' ? '접수하고 바로 대기하기' : '예약 완료하기';
        }

        */
        hospital.favorite = !hospital.favorite;
        button.classList.toggle('active', hospital.favorite);
        button.setAttribute('aria-pressed', String(hospital.favorite));
    }

    // 병원 예약하기 버튼 클릭 이벤트 (예약 모달 노출)
    bookHospital(index) {
        const hospital = this.hospitalsDb[index];
        if (!hospital) return;

        this.currentState.selectedHospitalIndex = index;
        this.currentState.bookedHospital = hospital.name;
        this.currentState.bookedDoctor = hospital.docName;
        
        // 예약 방식 선택 모달 노출
        this.openBookingModal();
    }

    // 신규: 카드에서 직접 비대면/대면 예약 처리
    bookHospitalWithType(index, type) {
        this.openBookingDetailsModal(index, type);
    }

    // 예약 상세 설정 모달 열기
    openBookingDetailsModal(index, type) {
        const hospital = this.hospitalsDb[index];
        if (!hospital) return;

        const bookingTitle = this.bookingDetailsModal
            ? this.bookingDetailsModal.querySelector('.modal-header h3')
            : null;
        if (bookingTitle) bookingTitle.innerText = type === 'telecare' ? '비대면 진료 접수' : '진료 예약 설정';
        if (this.btnSubmitBookingDetails) {
            this.btnSubmitBookingDetails.innerText = type === 'telecare' ? '접수하고 바로 대기하기' : '예약 완료하기';
        }

        this.currentState.tempBooking = {
            hospIndex: index,
            type: type,
            docIndex: 0,
            dateIndex: 0,
            timeText: '14:00'
        };

        if (this.bookingDetailsHospName) this.bookingDetailsHospName.innerText = hospital.name;
        if (this.bookingDetailsTypeBadge) {
            this.bookingDetailsTypeBadge.innerText = type === 'telecare' ? '비대면 진료' : '대면 진료';
            this.bookingDetailsTypeBadge.className = type === 'telecare' ? 'badge badge-complete' : 'badge';
            if (type === 'inperson') {
                this.bookingDetailsTypeBadge.style.backgroundColor = 'var(--color-accent)';
                this.bookingDetailsTypeBadge.style.color = '#fff';
            } else {
                this.bookingDetailsTypeBadge.style.backgroundColor = '';
                this.bookingDetailsTypeBadge.style.color = '';
            }
        }

        if (this.bookingTargetSelect) {
            this.bookingTargetSelect.onchange = () => {
                const selected = this.bookingTargetSelect.value;
                const member = selected === 'father' ? 'child' : selected;
                const profile = this.currentState.familyProfiles[member];
                this.currentState.bookingTarget = member === 'self' ? 'self' : 'family';
                if (this.inputFamilyName) this.inputFamilyName.value = profile.name.replace(' 님', '');
                if (this.selectFamilyRelation) this.selectFamilyRelation.value = member === 'mother' ? '엄마' : member === 'child' ? '아빠' : '본인';
            };
        }

        // 아래 입력칸·가상 자판 이벤트는 창을 열 때마다 다시 붙으면 한 번 눌러도 여러 번 입력되므로 처음 한 번만 붙인다.
        if (this.telecareSymptomInput && !this.telecareInputBound) {
            this.telecareSymptomInput.addEventListener('pointerdown', () => {
                this.telecareSymptomInput.focus({ preventScroll: true });
            });
        }
        const virtualKeyboard = document.getElementById('telecare-virtual-keyboard');
        const telecareExtra = document.getElementById('booking-details-telecare-extra');
        if (virtualKeyboard && this.telecareSymptomInput && !this.telecareInputBound) {
            this.telecareInputBound = true;
            this.telecareSymptomInput.addEventListener('focus', () => {
                telecareExtra?.classList.add('keyboard-open');
                // 자판이 입력칸 아래에 펼쳐지므로, 입력칸과 자판이 함께 보이도록 끝까지 내린다.
                const body = virtualKeyboard.closest('.modal-body');
                if (body) requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
            });
            this.telecareSymptomInput.addEventListener('blur', () => {
                if (!this.virtualKeyboardPointer) telecareExtra?.classList.remove('keyboard-open');
            });
            virtualKeyboard.addEventListener('pointerdown', () => {
                this.virtualKeyboardPointer = true;
            });
            virtualKeyboard.addEventListener('click', (event) => {
                const key = event.target.closest('button');
                if (!key) return;
                event.preventDefault();
                const action = key.dataset.key;
                const input = this.telecareSymptomInput;
                input.focus({ preventScroll: true });
                if (action === 'backspace') {
                    this.virtualJamoBuffer = this.virtualJamoBuffer.slice(0, -1);
                    input.value = composeKoreanJamo(this.virtualJamoBuffer);
                }
                else if (action === 'space') {
                    this.virtualJamoBuffer += ' ';
                    input.value = composeKoreanJamo(this.virtualJamoBuffer);
                }
                else if (action === 'done') {
                    this.virtualKeyboardPointer = false;
                    input.blur();
                    telecareExtra?.classList.remove('keyboard-open');
                }
                else if (!action || action === 'shift') {
                    this.virtualJamoBuffer += key.textContent.trim();
                    input.value = composeKoreanJamo(this.virtualJamoBuffer);
                }
                input.dispatchEvent(new Event('input', { bubbles: true }));
                this.virtualKeyboardPointer = false;
            });
        }

        const hospitalInfo = document.getElementById('booking-details-hosp-info');
        if (hospitalInfo) hospitalInfo.classList.toggle('hidden', type === 'inperson');

        // 비대면 전용 부가 설정 노출 제어 및 데이터 바인딩
        const extraEl = document.getElementById('booking-details-telecare-extra');
        if (extraEl) extraEl.classList.remove('keyboard-open');
        this.virtualJamoBuffer = '';
        this.virtualKeyboardPointer = false;
        if (type === 'telecare') {
            if (extraEl) extraEl.classList.remove('hidden');
            
            const member = this.currentState.activeFamilyMember;
            if (this.bookingTargetSelect) {
                for (const option of this.bookingTargetSelect.options) {
                    const key = option.value === 'father' ? 'child' : option.value;
                    const relation = key === 'self' ? '본인' : key === 'mother' ? '엄마' : '아빠';
                    option.textContent = `${this.currentState.familyProfiles[key].name.replace(' 님', '')} (${relation})`;
                }
                this.bookingTargetSelect.value = member === 'child' ? 'father' : member;
                this.bookingTargetSelect.onchange();
            }
            // 접수 증상요약창은 빈칸으로 두기
            if (this.telecareSymptomInput) {
                this.telecareSymptomInput.value = '';
            }
        } else {
            if (extraEl) extraEl.classList.add('hidden');
        }

        document.getElementById('booking-symptom-error').hidden = true;
        this.telecareSymptomInput.removeAttribute('aria-invalid');
        this.renderBookingDetailsOptions();

        if (this.bookingDetailsModal) {
            this.bookingDetailsModal.classList.remove('hidden');
        }
    }

    closeBookingDetailsModal() {
        if (this.bookingDetailsModal) {
            this.bookingDetailsModal.classList.add('hidden');
        }
    }

    // 옵션 렌더링 (의사, 날짜, 시간)
    renderBookingDetailsOptions() {
        const temp = this.currentState.tempBooking;
        const hospIndex = temp.hospIndex;
        const type = temp.type;
        const hospital = this.hospitalsDb[hospIndex];
        const doctors = hospital.doctors || [{ name: hospital.docName.split(' ')[0], desc: '전문의' }];

        // 비대면 예약 시 날짜/시간 컨테이너 노출 제어
        const doctorContainer = this.bookingDetailsDocGrid ? this.bookingDetailsDocGrid.parentElement : null;
        const dateSection = this.bookingDetailsDateRow ? this.bookingDetailsDateRow.parentElement : null;
        const timeSection = this.bookingDetailsTimeGrid ? this.bookingDetailsTimeGrid.parentElement : null;
        if (type === 'telecare') {
            if (doctorContainer) doctorContainer.classList.add('hidden');
            if (dateSection) dateSection.classList.add('hidden');
            if (timeSection) timeSection.classList.add('hidden');
            if (this.inputFamilyName) this.inputFamilyName.value = '';
        } else {
            if (doctorContainer) doctorContainer.classList.remove('hidden');
            if (dateSection) dateSection.classList.remove('hidden');
            if (timeSection) timeSection.classList.remove('hidden');
        }

        // 1. 의사 렌더링
        if (this.bookingDetailsDocGrid) {
            this.bookingDetailsDocGrid.innerHTML = '';
            doctors.forEach((doc, idx) => {
                const isSelected = idx === temp.docIndex ? 'selected' : '';
                
                // 비대면 전용 의사별 실시간 대기 현황 문구 추가
                let queueHtml = '';
                if (type === 'telecare') {
                    const waitInfo = idx === 0
                        ? '<span class="ml-6px p-2px-6px fs-fs-caption fw-700 r-4px bg-rgba-15-98-254-0_08 c-color-primary">대기 2명 (예상 대기 10분)</span>'
                        : '<span class="ml-6px p-2px-6px fs-fs-caption fw-700 r-4px bg-rgba-40-167-69-0_08 c-28a745">대기 0명 (즉시 진료 연결)</span>';
                    queueHtml = waitInfo;
                }

                const card = document.createElement('button');
                card.type = 'button';
                card.className = `doc-select-card ${isSelected}`;
                card.setAttribute('aria-pressed', String(Boolean(isSelected)));
                card.innerHTML = `
                    <span class="doc-avatar-small" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="8" r="3.2"></circle>
                            <path d="M5.5 19c.7-3.2 3.1-5 6.5-5s5.8 1.8 6.5 5"></path>
                        </svg>
                    </span>
                    <div class="doc-select-info">
                        <h5 class="d-flex items-center">${doc.name}</h5>
                        <p class="d-flex items-center flex-wrap-wrap gap-4px">${doc.desc} ${queueHtml}</p>
                    </div>
                `;
                card.addEventListener('click', () => {
                    temp.docIndex = idx;
                    const cards = this.bookingDetailsDocGrid.querySelectorAll('.doc-select-card');
                    cards.forEach((c, cidx) => {
                        if (cidx === idx) c.classList.add('selected');
                        else c.classList.remove('selected');
                        c.setAttribute('aria-pressed', String(cidx === idx));
                    });
                });
                this.bookingDetailsDocGrid.appendChild(card);
            });
        }

        // 오늘 예약 가능한 시간이 하나도 없으면 내일을 기본으로 고른다.
        if (this.currentState.tempBooking.dateIndex === 0
            && this.bookingTimeSlots.every(time => this.isPastBookingSlot(0, time))) {
            this.currentState.tempBooking.dateIndex = 1;
        }

        // 2. 날짜 렌더링 (오늘 기준 일주일)
        if (this.bookingDetailsDateRow) {
            this.bookingDetailsDateRow.innerHTML = '';
            const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
            const today = new Date();
            const lastVisibleDate = new Date(today);
            lastVisibleDate.setDate(today.getDate() + 4);
            document.getElementById('booking-date-month').textContent = today.getMonth() === lastVisibleDate.getMonth()
                ? `${today.getMonth() + 1}월`
                : `${today.getMonth() + 1}월 · ${lastVisibleDate.getMonth() + 1}월`;

            for (let i = 0; i < 7; i++) {
                const date = new Date(today);
                date.setDate(today.getDate() + i);

                const isToday = i === 0;
                const dayLabel = dayNames[date.getDay()];
                const dateString = date.getDate();
                
                const isSelected = i === this.currentState.tempBooking.dateIndex ? 'selected' : '';
                const card = document.createElement('button');
                card.type = 'button';
                card.className = `date-select-card ${isSelected}`;
                card.setAttribute('aria-label', `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 ${dayLabel}요일${isToday ? ' (오늘)' : ''}`);
                card.setAttribute('aria-pressed', String(Boolean(isSelected)));
                if (isToday) card.setAttribute('aria-current', 'date');
                card.innerHTML = `
                    <span class="date-day">${dayLabel}</span>
                    <span class="date-num">${dateString}</span>
                    ${isToday ? '<span class="date-today-dot" aria-hidden="true" title="오늘"></span>' : ''}
                `;
                card.addEventListener('click', () => {
                    this.currentState.tempBooking.dateIndex = i;
                    const cards = this.bookingDetailsDateRow.querySelectorAll('.date-select-card');
                    cards.forEach((c, cidx) => {
                        if (cidx === i) c.classList.add('selected');
                        else c.classList.remove('selected');
                        c.setAttribute('aria-pressed', String(cidx === i));
                    });
                    this.refreshBookingTimeSlots();
                });
                this.bookingDetailsDateRow.appendChild(card);
            }
        }

        // 3. 시간 렌더링
        if (this.bookingDetailsTimeGrid) {
            this.bookingDetailsTimeGrid.innerHTML = '';
            this.bookingTimeSlots.forEach((time) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'time-select-btn';
                btn.dataset.time = time;
                btn.innerText = time;
                btn.addEventListener('click', () => {
                    if (btn.disabled) return;
                    this.currentState.tempBooking.timeText = time;
                    this.refreshBookingTimeSlots();
                });
                this.bookingDetailsTimeGrid.appendChild(btn);
            });
            this.refreshBookingTimeSlots();
        }
    }

    get bookingTimeSlots() {
        return ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
            '12:00', '14:00', '14:30', '15:00', '15:30',
            '16:00', '16:30', '17:00', '17:30'];
    }

    // 오늘 날짜에서 이미 지난 시간(현재 시각 이전)은 예약할 수 없다.
    isPastBookingSlot(dateIndex, time) {
        if (dateIndex !== 0 || !time) return false;
        const [hour, minute] = time.split(':').map(Number);
        const now = new Date();
        return hour * 60 + minute <= now.getHours() * 60 + now.getMinutes();
    }

    // 날짜를 바꿀 때마다 지난 시간을 막고, 선택이 막히면 가장 이른 가능한 시간으로 옮긴다.
    refreshBookingTimeSlots() {
        if (!this.bookingDetailsTimeGrid) return;
        const temp = this.currentState.tempBooking;
        const buttons = [...this.bookingDetailsTimeGrid.querySelectorAll('.time-select-btn')];
        buttons.forEach((btn) => {
            const past = this.isPastBookingSlot(temp.dateIndex, btn.dataset.time);
            btn.disabled = past;
            btn.classList.toggle('is-past', past);
            btn.title = past ? '이미 지난 시간이에요' : '';
        });
        if (!temp.timeText || this.isPastBookingSlot(temp.dateIndex, temp.timeText)) {
            temp.timeText = buttons.find(btn => !btn.disabled)?.dataset.time || null;
        }
        buttons.forEach(btn => btn.classList.toggle('selected', btn.dataset.time === temp.timeText));
        const note = document.getElementById('booking-time-note');
        if (note) note.hidden = Boolean(temp.timeText);
    }

    // 예약 완료 제출
    submitBookingDetails() {
        const temp = this.currentState.tempBooking;

        const member = temp.type === 'telecare'
            ? (this.bookingTargetSelect.value === 'father' ? 'child' : this.bookingTargetSelect.value)
            : this.currentState.activeFamilyMember;
        if (temp.type !== 'telecare' && (!temp.timeText || this.isPastBookingSlot(temp.dateIndex, temp.timeText))) {
            // 창을 열어 둔 사이 시간이 지났을 수 있어 제출 직전에 한 번 더 확인한다.
            const hadTime = Boolean(temp.timeText);
            this.refreshBookingTimeSlots();
            showToast(hadTime && temp.timeText
                ? '선택한 시간이 지나 가장 이른 시간으로 바꿨어요. 확인 후 다시 눌러 주세요.'
                : '예약할 시간을 골라 주세요.');
            return;
        }
        const symptomText = temp.type === 'telecare' ? this.telecareSymptomInput.value.trim() : this.currentState.symptomInput;
        const result = temp.type === 'telecare' ? this.matchSymptom(symptomText) : null;
        const error = document.getElementById('booking-symptom-error');
        if (temp.type === 'telecare' && !result) {
            error.textContent = symptomText ? '입력한 내용으로는 안내하기 어려워요. 어디가 어떻게 불편한지 다시 적어 주세요.' : '접수할 증상을 입력해 주세요.';
            error.hidden = false;
            this.telecareSymptomInput.setAttribute('aria-invalid', 'true');
            this.telecareSymptomInput.focus({ preventScroll: true });
            error.scrollIntoView({ block: 'nearest' });
            return;
        }
        error.hidden = true;
        this.telecareSymptomInput.removeAttribute('aria-invalid');
        if (member !== this.currentState.activeFamilyMember) this.switchProfile(member);
        if (result?.analyzedDanger === '응급') {
            this.closeBookingDetailsModal();
            this.finishSymptomAnalysis(symptomText);
            this.navigateTo('symptom-check');
            return;
        }
        if (result) Object.assign(this.currentState, result);
        if (result) this.filterHospitals(result.analyzedDept);
        const hospital = this.hospitalsDb[temp.hospIndex];
        const selectedDoc = hospital.doctors[temp.docIndex] || hospital.doctors[0];
        const profile = this.currentState.familyProfiles[member];
        const relation = member === 'self' ? '본인' : member === 'mother' ? '엄마' : '아빠';
        this.currentState.bookedTargetName = `${profile.name.replace(' 님', '')} (${relation})`;
        this.currentState.bookedFamilyMember = member;
        this.currentState.bookedSymptomText = symptomText || '예약 진료';
        this.currentState.bookedSymptomResult = Object.fromEntries([
            'analyzedDept', 'analyzedDisease', 'analyzedReason', 'analyzedDanger',
            'analyzedDangerScore', 'analyzedDiseaseProb'
        ].map(key => [key, this.currentState[key]]));

        // 이전 통화의 완료 타이머가 새 예약을 완료하지 않도록 확정 시점에 정리한다.
        clearInterval(this.currentState.activeCountdown);
        clearTimeout(this.telecareAutoConnectTimer1);
        clearTimeout(this.telecareAutoConnectTimer2);

        // 1. 상태 반영
        this.currentState.selectedHospitalIndex = temp.hospIndex;
        this.currentState.bookedHospital = hospital.name;
        this.currentState.bookedDoctor = `${selectedDoc.name} (${selectedDoc.desc})`;
        this.currentState.consultationType = temp.type;
        this.currentState.isBooked = true;
        this.currentState.telecareCallState = 'waiting';
        this.currentState.consultationStartedAt = null;
        this.currentState.prescriptionUnlocked = false;
        this.currentState.medicationActive = false;
        clearInterval(this.currentState.deliveryTimer);
        this.currentState.deliveryTimer = null;
        this.currentState.deliveryStep = 0;

        // 날짜 및 시간 텍스트 만들기
        let formattedDate = '';
        let bookedTimeVal = '';

        if (temp.type === 'telecare') {
            const today = new Date();
            const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
            formattedDate = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')} (오늘)`;
            bookedTimeVal = temp.docIndex === 0 ? '대기열 접수 (약 10분 대기)' : '대기열 접수 (즉시 연결)';
            this.currentState.bookedAt = today.getTime();
        } else {
            const today = new Date();
            const date = new Date(today);
            date.setDate(today.getDate() + temp.dateIndex);
            const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
            const dayLabel = temp.dateIndex === 0 ? '오늘' : `${dayNames[date.getDay()]}요일`;
            formattedDate = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')} (${dayLabel})`;
            bookedTimeVal = temp.timeText;
            const [hour, minute] = temp.timeText.split(':').map(Number);
            date.setHours(hour, minute, 0, 0);
            this.currentState.bookedAt = date.getTime();
        }

        // 신규: 상태에 예약 날짜/시간 및 선택 의사 저장 (화면 갱신 시 덮어쓰기 방지)
        this.currentState.bookedDate = formattedDate;
        this.currentState.bookedTime = bookedTimeVal;
        this.currentState.bookedDoctorIndex = temp.docIndex;

        // 2. 진료실 정보 즉시 갱신 (의사 카드)
        if (this.activeDocHospital) this.activeDocHospital.innerText = hospital.name;
        if (this.activeDocName) this.activeDocName.innerText = `${selectedDoc.name} (${selectedDoc.desc})`;
        
        // 처방전 관련 미리 세팅
        const randomRx = `Rx-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${100 + Math.floor(Math.random() * 900)}`;
        this.currentState.prescriptionId = randomRx;
        
        if (this.rxSummaryDocName) this.rxSummaryDocName.innerText = selectedDoc.name.split(' ')[0] + ' 의사';
        if (this.rxSummaryIdText) this.rxSummaryIdText.innerText = `Rx No. ${randomRx}`;
        if (this.rxSummaryMedName) this.rxSummaryMedName.innerText = `${this.currentState.analyzedDept} 처방 안내 예시`;

        // 3. 대면 진료 예약 티켓 정보 반영
        const ticketHosp = document.getElementById('ticket-hospital-name');
        const ticketDoc = document.getElementById('ticket-doctor-name');
        const ticketDate = document.getElementById('ticket-date');
        const ticketTime = document.getElementById('ticket-time');
        if (ticketHosp) ticketHosp.innerText = hospital.name;
        if (ticketDoc) ticketDoc.innerText = `${selectedDoc.name} (${selectedDoc.desc})`;
        if (ticketDate) ticketDate.innerText = formattedDate;
        if (ticketTime) ticketTime.innerText = temp.timeText;

        // 4. 모달 닫고 화면 전환
        this.updateCareGuideUI();
        this.closeBookingDetailsModal();
        this.navigateTo('telecare');
        this.updateTelecareScreen();
    }

    openBookingModal() {
        if (this.bookingModalOverlay) {
            this.bookingModalOverlay.classList.remove('hidden');
        }
    }

    closeBookingModal() {
        if (this.bookingModalOverlay) {
            this.bookingModalOverlay.classList.add('hidden');
        }
    }

    selectConsultationType(type) {
        this.closeBookingModal();
        this.openBookingDetailsModal(this.currentState.selectedHospitalIndex, type);
    }

    updateTelecareScreen() {
        // 1. 모든 컨테이너와 뷰 요소 취득
        const inpersonBooked = document.getElementById('inperson-booked-view');
        const inpersonActive = document.getElementById('inperson-active-view');
        const inpersonEmpty = document.getElementById('inperson-empty-view');
        
        const telecareBooked = document.getElementById('telecare-booked-view');
        const telecareActive = document.getElementById('telecare-active-view');
        const telecarePrescription = document.getElementById('telecare-prescription-view');
        const telecareEmpty = document.getElementById('telecare-empty-view');

        // 처방 발급 후 재진입 시에는 화상통화가 아닌 처방 확인 카드를 우선 표시
        if (this.currentState.prescriptionUnlocked && this.currentState.consultationType === 'telecare') {
            this.currentState.isBooked = false;
            this.currentState.telecareCallState = 'finished';
        }

        // 상단 타이틀 고정
        if (this.telecareScreenTitle) {
            this.telecareScreenTitle.innerText = '진료 예약';
        }

        // 2. 대면 예약 (In-person) 탭 상태 업데이트
        if (this.currentState.isBooked && this.currentState.consultationType === 'inperson') {
            if (inpersonEmpty) inpersonEmpty.classList.add('hidden');
            
            const hospital = this.hospitalsDb[this.currentState.selectedHospitalIndex] || { name: this.currentState.bookedHospital };
            const time = this.currentState.bookedTime || '14:00';
            
            if (this.currentState.telecareCallState === 'waiting') {
                if (inpersonBooked) inpersonBooked.classList.remove('hidden');
                if (inpersonActive) inpersonActive.classList.add('hidden');
                
                // 티켓 상세 채우기
                const ticketPatient = document.getElementById('ticket-patient-name');
                const ticketHosp = document.getElementById('ticket-hospital-name');
                const ticketDoc = document.getElementById('ticket-doctor-name');
                const ticketDate = document.getElementById('ticket-date');
                const ticketTime = document.getElementById('ticket-time');

                if (ticketPatient) {
                    ticketPatient.innerText = (this.currentState.bookedTargetName || '').split(' (')[0];
                }
                if (ticketHosp) ticketHosp.innerText = this.currentState.bookedHospital || hospital.name;
                if (ticketDoc) ticketDoc.innerText = this.currentState.bookedDoctor || hospital.docName || '김민준 의사';
                if (ticketDate) ticketDate.innerText = this.currentState.bookedDate || `${new Date().getFullYear()}.${String(new Date().getMonth()+1).padStart(2,'0')}.${String(new Date().getDate()).padStart(2,'0')} (오늘)`;
                if (ticketTime) ticketTime.innerText = time;

                // [기획 개선] 자동 화면전환 제거: 병원 도착 후 접수완료 버튼을 누를 때까지 본 페이지 대기 상태로 유지
                if (this.inpersonTransitionTimer) {
                    clearTimeout(this.inpersonTransitionTimer);
                    this.inpersonTransitionTimer = null;
                }
            } else if (this.currentState.telecareCallState === 'inperson_active') {
                if (inpersonBooked) inpersonBooked.classList.add('hidden');
                if (inpersonActive) inpersonActive.classList.remove('hidden');
            }
        } else {
            // 대면 예약 정보 없음
            if (inpersonBooked) inpersonBooked.classList.add('hidden');
            if (inpersonActive) inpersonActive.classList.add('hidden');
            if (inpersonEmpty) inpersonEmpty.classList.remove('hidden');
        }

        // 3. 비대면 진료 (Telecare) 탭 상태 업데이트
        if (this.currentState.isBooked && this.currentState.consultationType === 'telecare') {
            if (telecareEmpty) telecareEmpty.classList.add('hidden');
            
            const hospital = this.hospitalsDb[this.currentState.selectedHospitalIndex] || { name: this.currentState.bookedHospital };
            
            // 의사 카드 정보
            if (this.activeDocHospital) this.activeDocHospital.innerText = this.currentState.bookedHospital || hospital.name;
            if (this.activeDocName) this.activeDocName.innerText = this.currentState.bookedDoctor || hospital.docName;
            if (this.activeDocAvatar) {
                this.activeDocAvatar.innerHTML = '<img src="assets/avatars/avatar_doctor.perf.webp" alt="담당 의사">';
            }
            
            if (this.currentState.telecareCallState === 'waiting') {
                if (telecareBooked) telecareBooked.classList.remove('hidden');
                if (telecareActive) telecareActive.classList.add('hidden');
                if (telecarePrescription) telecarePrescription.classList.add('hidden');
                if (this.activeDocStatus) this.activeDocStatus.innerText = '진료 대기 중';
                
                // 대기 시간 및 예상 진료비 동적 업데이트
                const waitOrderEl = document.getElementById('wait-order-text');
                const waitTimeEl = document.getElementById('wait-time-text');
                const waitFeeEl = document.getElementById('wait-fee-text');
                
                const docIdx = this.currentState.bookedDoctorIndex || 0;
                if (waitOrderEl) {
                    waitOrderEl.innerText = docIdx === 0 ? '3번째' : '1번째';
                }
                if (waitTimeEl) {
                    waitTimeEl.innerText = docIdx === 0 ? '10분' : '즉시 진료';
                }
                if (waitFeeEl) waitFeeEl.innerText = '5,200원';

                // 접수 증상 및 진료 대상 미리보기 반영
                const symptomPreviewEl = document.getElementById('telecare-symptom-preview');
                if (symptomPreviewEl) {
                    symptomPreviewEl.innerText = this.currentState.bookedSymptomText || '감기 몸살 증상';
                }
                const targetPreviewEl = document.getElementById('telecare-target-preview');
                if (targetPreviewEl) {
                    const targetName = this.currentState.bookedTargetName;
                    targetPreviewEl.innerText = targetName && !targetName.startsWith('홍길동') ? targetName : '이지은 (본인)';
                }

                // 자동 연결 시뮬레이션 설정 (3초 뒤 화상 연결)
                const bellEl = document.getElementById('wait-ringing-bell');
                const statusTextEl = document.getElementById('telecare-auto-connect-status');
                const connectPanel = bellEl ? bellEl.parentElement : null;
                if (connectPanel) connectPanel.classList.add('telecare-connect-panel');
                
                // 초기화
                if (bellEl) {
                    bellEl.classList.remove('bell-shaking');
                }
                if (connectPanel) connectPanel.classList.remove('ringing');
                if (statusTextEl) {
                    statusTextEl.innerText = '의사 선생님의 연결을 기다리는 중...';
                    statusTextEl.style.color = 'var(--color-primary)';
                }

                if (this.telecareAutoConnectTimer1) clearTimeout(this.telecareAutoConnectTimer1);
                if (this.telecareAutoConnectTimer2) clearTimeout(this.telecareAutoConnectTimer2);

                // 1.5초 뒤 종(bell)이 흔들거리며 수신 알림 상태로 전환
                this.telecareAutoConnectTimer1 = setTimeout(() => {
                    if (this.currentState.isBooked && this.currentState.consultationType === 'telecare' && this.currentState.telecareCallState === 'waiting') {
                        if (bellEl) {
                            bellEl.classList.add('bell-shaking');
                        }
                        if (connectPanel) connectPanel.classList.add('ringing');
                        if (statusTextEl) {
                            statusTextEl.innerText = '의사 선생님이 연결을 요청하고 있어요';
                            statusTextEl.style.color = '#fa5252';
                        }
                    }
                }, 1500);

                // 3초 뒤 최종 화상 연결 시작
                this.telecareAutoConnectTimer2 = setTimeout(() => {
                    if (this.currentState.isBooked && this.currentState.consultationType === 'telecare' && this.currentState.telecareCallState === 'waiting') {
                        this.startTelecareConsultation();
                    }
                }, 3000);
            } else if (this.currentState.telecareCallState === 'active') {
                if (telecareBooked) telecareBooked.classList.add('hidden');
                if (telecareActive) telecareActive.classList.remove('hidden');
                if (telecarePrescription) telecarePrescription.classList.add('hidden');

                const activeCallDocEl = document.getElementById('active-call-doc-name');
                const activeCallHospEl = document.getElementById('active-call-hosp-name');
                const webcamAvatar = document.querySelector('#telecare-active-view .doc-webcam-avatar > div > span');
                if (webcamAvatar) webcamAvatar.innerHTML = '<img src="assets/avatars/avatar_doctor.perf.webp" alt="담당 의사">';
                const userPreview = document.querySelector('#telecare-active-view .user-camera-preview > span:first-child');
                if (userPreview) {
                    const target = this.currentState.bookedTargetName || '';
                    const patientAsset = target.includes('엄마')
                        ? 'profile-mother-storybook.webp'
                        : target.includes('아빠')
                            ? 'profile-father-storybook.webp'
                            : 'profile-self.webp';
                    const patientLabelText = target.includes('(본인)') || !target ? '나 (이지은)' : target;
                    userPreview.innerHTML = `<img src="assets/avatars/${patientAsset}" alt="진료 대상 프로필"><span class="pos-absolute bottom-4px left-4px fs-fs-caption fw-800 c-fff bg-rgba-0-0-0-0_5 p-1px-4px r-3px"></span>`;
                    userPreview.querySelector('span').textContent = patientLabelText;
                }
                if (activeCallDocEl) activeCallDocEl.innerText = this.currentState.bookedDoctor || hospital.docName || '김민준 의사';
                if (activeCallHospEl) activeCallHospEl.innerText = this.currentState.bookedHospital || hospital.name || '하트서울내과의원';
            }
        } else {
            // 비대면 예약 정보 없음
            if (telecareBooked) telecareBooked.classList.add('hidden');
            if (telecareActive) telecareActive.classList.add('hidden');
            
            // 만약 처방 요약서가 발급된 상태라면 처방전 확인 뷰 노출
            if (this.currentState.prescriptionUnlocked) {
                if (telecarePrescription) telecarePrescription.classList.remove('hidden');
                if (telecareEmpty) telecareEmpty.classList.add('hidden');
            } else {
                if (telecarePrescription) telecarePrescription.classList.add('hidden');
                if (telecareEmpty) telecareEmpty.classList.remove('hidden');
            }
        }

        // 4. 예약 상태인 경우 예약 형식에 맞춰 탭을 자동으로 보여줌
        if (this.currentState.prescriptionUnlocked && this.currentState.consultationType === 'telecare') {
            this.switchTelecareTab('telecare');
        } else if (this.currentState.isBooked) {
            this.switchTelecareTab(this.currentState.consultationType);
        } else {
            // 예약이 없으면 기본으로 대면 예약 탭 선택
            this.switchTelecareTab('inperson');
        }
    }

    switchTelecareTab(tabType) {
        const btnInperson = document.getElementById('tab-btn-inperson');
        const btnTelecare = document.getElementById('tab-btn-telecare');
        const contentInperson = document.getElementById('tab-content-inperson');
        const contentTelecare = document.getElementById('tab-content-telecare');

        if (tabType === 'inperson') {
            if (btnInperson) btnInperson.classList.add('active');
            if (btnTelecare) btnTelecare.classList.remove('active');
            if (contentInperson) contentInperson.classList.remove('hidden');
            if (contentTelecare) contentTelecare.classList.add('hidden');
        } else {
            if (btnTelecare) btnTelecare.classList.add('active');
            if (btnInperson) btnInperson.classList.remove('active');
            if (contentTelecare) contentTelecare.classList.remove('hidden');
            if (contentInperson) contentInperson.classList.add('hidden');
        }
    }

    cancelBooking() {
        this.toggleCancelConfirmModal(true);
    }

    toggleCancelConfirmModal(show) {
        if (this.cancelConfirmModal) {
            if (show) this.cancelConfirmModal.classList.remove('hidden');
            else this.cancelConfirmModal.classList.add('hidden');
        }
    }

    togglePrescriptionDetailModal(show) {
        if (this.prescriptionDetailModal) {
            if (show) this.prescriptionDetailModal.classList.remove('hidden');
            else this.prescriptionDetailModal.classList.add('hidden');
        }
    }

    updateCareGuideUI() {
        const reportEl = document.getElementById('care-report-text');
        const lifeEl = document.getElementById('care-life-text');
        const nextEl = document.getElementById('care-next-text');
        if (!reportEl || !lifeEl || !nextEl) return;

        const disease = this.currentState.analyzedDisease || '';
        const dept = this.currentState.analyzedDept || '';
        const danger = this.currentState.analyzedDanger || '';
        const symptomInput = this.currentState.bookedSymptomText || this.currentState.symptomInput || '';

        let careReport = '';
        let careLife = '';
        let careNext = '';

        if (danger === '응급') {
            careReport = '가슴 통증과 식은땀, 왼팔 저림은 심근경색에서 나타날 수 있는 응급 증상이에요. 치료가 늦어지면 위험할 수 있어요.';
            careLife = '움직임을 전면 중단하고 그 자리에 편안하게 기대 앉으십시오. 구급대원이 오기 전까지 절대 걸어다니거나 대기하지 마시고 안정을 취해 주십시오.';
            careNext = '진료 예약 대신 지금 바로 119에 전화하거나 가까운 응급실로 가세요.';
        } else if (disease.includes('장염') || disease.includes('위염') || disease.includes('배') || disease.includes('복통') || disease.includes('설사') || dept === '소화기내과' || dept === '내과') {
            careReport = '급성 장 점막 염증 또는 위벽 자극 소견으로 인한 더부룩함 및 배 앓이 복통이 유발될 수 있습니다.';
            careLife = '당분간 금식하거나 자극이 적은 따뜻한 보리차, 미음/죽을 소량 섭취하세요. 차가운 음료나 기름진 밀가루 식사는 가급적 삼가 주세요.';
            careNext = '처방 약물 3~5일 복용 후 증상 개선도를 확인하되, 구토/발열/혈변 증상이 가중될 시 즉시 내과 외래 내원을 권장합니다.';
        } else if (disease.includes('비염')) {
            careReport = '알레르기 반응으로 코 점막이 붓고 콧물, 재채기, 코막힘이 나타나는 알레르기성 비염 관리가 필요합니다.';
            careLife = '처방받은 비염약을 정해진 시간에 복용하고 외출 후 손과 얼굴을 씻으세요. 실내 먼지와 집먼지진드기를 줄이는 것도 도움이 됩니다.';
            careNext = '호흡 곤란이나 얼굴 부종이 생기거나 증상이 계속되면 이비인후과 진료를 받으세요.';
        } else if (disease.includes('고혈압') || disease.includes('혈압')) {
            careReport = '혈압이 높게 유지되는 고혈압 관리가 필요합니다. 꾸준한 혈압 측정과 처방약 복용으로 심혈관 부담을 줄이는 것이 중요합니다.';
            careLife = '매일 같은 시간에 혈압을 측정하고 기록하세요. 처방받은 혈압약은 정해진 시간에 복용하고 짠 음식과 과도한 카페인을 줄여 주세요.';
            careNext = '혈압이 계속 높거나 심한 두통, 어지럼증, 흉통이 나타나면 의료진에게 상담하거나 즉시 진료를 받으세요.';
        } else if (dept === '순환기내과') {
            careReport = '가슴 압박감은 심장 혈관 문제에서 나타날 수 있어요. 심전도 같은 검사가 필요한지 의사와 상의하세요.';
            careLife = '평소 무거운 짐을 들거나 격렬한 운동을 금하십시오. 가슴 압박감이 발생하면 즉시 하던 일을 멈추고 제자리에 앉아 휴식해 주세요.';
            careNext = '진료 후 증상 관리를 위해 1주일 이내 순환기내과 전문의 예약 및 지속 관찰을 권장합니다.';
        } else if (dept === '이비인후과' || disease.includes('편도') || disease.includes('인후염')) {
            careReport = '목 통증과 부기는 편도의 염증에서 흔히 나타나요. 처방받은 약을 끝까지 복용하세요.';
            careLife = '자극적이거나 뜨거운 음식을 멀리하고 식사는 부드러운 유동식을 권장합니다. 목이 건조해지지 않도록 가습기를 작동하고 물을 자주 섭취하세요.';
            careNext = '약을 복용하고 3~5일이 지나도 나아지지 않으면 이비인후과를 다시 방문하세요.';
        } else if (dept === '신경과') {
            careReport = '두통과 어지럼은 스트레스나 근육 긴장, 균형 기관 문제로 나타날 수 있어요.';
            careLife = '소음과 빛이 적은 조용하고 어두운 환경에서 머리를 편하게 눕히고 휴식을 취하세요. 차가운 찜질 팩을 이마나 관자놀이에 대어주면 좋습니다.';
            careNext = '증상이 이어지면 1주일 안에 신경과 진료를 받으세요.';
        } else if (dept === '안과' || disease.includes('결막염') || disease.includes('건조증')) {
            careReport = '눈 충혈과 가려움은 결막염이나 안구 건조증에서 흔히 나타나요.';
            careLife = '눈을 절대 비비거나 만지지 마시고 렌즈 착용을 일시 정지해 주세요. 안약을 점안할 때는 반드시 비누로 손을 완전히 씻은 후 주입하십시오.';
            careNext = '안약을 3일 넣어도 나아지지 않으면 안과를 다시 방문하세요.';
        } else if (symptomInput) {
            careReport = `입력한 증상('${symptomInput}')에 맞춘 건강 관리 안내예요.`;
            careLife = '충분한 수면과 균형 잡힌 영양 식단을 유지하고 가벼운 스트레칭으로 신체 긴장을 이완해 주세요. 충분한 양의 비타민을 섭취해 주세요.';
            careNext = '신체 증상이 소실되지 않고 가중될 경우 3일 이내 담당 의사에게 재방문하여 치료를 받으시길 바랍니다.';
        } else {
            careReport = '증상 분석을 진행하시면 개인 맞춤 건강 리포트가 여기에 생성됩니다.';
            careLife = '증상 분석 결과에 따른 생활 수칙이 안내됩니다.';
            careNext = '적절한 진료 방문 주기를 추천해 드립니다.';
        }

        reportEl.innerText = careReport;
        lifeEl.innerText = careLife;
        nextEl.innerText = careNext;
    }

    executeBookingCancellation() {
        this.currentState.isBooked = false;
        this.currentState.telecareCallState = 'idle';
        this.currentState.bookedHospital = '';
        this.currentState.bookedDoctor = '';
        if (this.inpersonTransitionTimer) {
            clearTimeout(this.inpersonTransitionTimer);
            this.inpersonTransitionTimer = null;
        }
        if (this.telecareAutoConnectTimer1) {
            clearTimeout(this.telecareAutoConnectTimer1);
            this.telecareAutoConnectTimer1 = null;
        }
        if (this.telecareAutoConnectTimer2) {
            clearTimeout(this.telecareAutoConnectTimer2);
            this.telecareAutoConnectTimer2 = null;
        }
        this.updateTelecareScreen();
        this.toggleCancelConfirmModal(false);
        showToast('예약을 취소했어요.');
    }

    modifyBooking() {
        if (!this.currentState.isBooked) {
            showToast('변경할 예약이 없어요.');
            return;
        }
        const member = this.currentState.bookedFamilyMember || this.currentState.activeFamilyMember;
        if (member !== this.currentState.activeFamilyMember) this.switchProfile(member);
        Object.assign(this.currentState, this.currentState.bookedSymptomResult || {});
        this.filterHospitals(this.currentState.analyzedDept);
        const hospitalIndex = this.hospitalsDb.findIndex(hospital => hospital.name === this.currentState.bookedHospital);
        this.openBookingDetailsModal(hospitalIndex >= 0 ? hospitalIndex : 0, this.currentState.consultationType);
        const temp = this.currentState.tempBooking;
        temp.docIndex = this.currentState.bookedDoctorIndex || 0;
        if (temp.type === 'inperson') {
            const date = new Date(this.currentState.bookedAt);
            const today = new Date();
            const dateIndex = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
                - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000;
            if (dateIndex >= 0 && dateIndex < 5) temp.dateIndex = dateIndex;
            temp.timeText = this.currentState.bookedTime;
        }
        this.renderBookingDetailsOptions();
    }

    // 대면 진료 관련 인터랙션
    toggleDirectionsModal(show) {
        if (this.directionsModal) {
            if (show) {
                this.directionsModal.classList.remove('hidden');
                
                const hosp = this.hospitalsDb[this.currentState.selectedHospitalIndex ?? 0];
                const distance = hosp?.distance ?? '350m';
                const meters = parseFloat(distance) * (distance.includes('km') ? 1000 : 1);
                // map-area.perf.webp 위 내 위치(203,143)와 H1·H2 핀 끝 좌표
                const route = this.currentState.selectedHospitalIndex === 1 ? '203,143 203,118' : '203,143 172,143 172,62 137,47';
                document.getElementById('directions-map').innerHTML = `
                    <img src="assets/map-area.perf.webp" alt="">
                    <svg viewBox="0 0 402 226" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                        <polyline points="${route}"/>
                    </svg>`;
                const descEl = document.getElementById('directions-text-desc');
                if (descEl) descEl.textContent = `도보 약 ${distance}, 약 ${Math.max(1, Math.round(meters / 80))}분 (시연용 예시 경로)`;
            } else {
                this.directionsModal.classList.add('hidden');
            }
        }
    }

    confirmInpersonVisit() {
        this.currentState.consultationStartedAt = Math.max(Date.now(), this.currentState.bookedAt || Date.now());
        const demoDate = new Date(this.currentState.consultationStartedAt);
        const dateText = `${demoDate.getFullYear()}.${String(demoDate.getMonth() + 1).padStart(2, '0')}.${String(demoDate.getDate()).padStart(2, '0')}`;
        const timeText = `${String(demoDate.getHours()).padStart(2, '0')}:${String(demoDate.getMinutes()).padStart(2, '0')}`;
        document.getElementById('inperson-demo-clock').textContent = `시연 시각 · ${dateText} ${timeText}`;
        this.currentState.telecareCallState = 'inperson_active';
        this.updateTelecareScreen();
        showToast('예약 시각에 방문한 상황으로 시연해요. 실제 시간이나 예약은 바뀌지 않아요.');
    }

    completeInpersonConsultation() {
        this.completeConsultation();
    }

    // 비대면 화상 진료 개시
    startTelecareConsultation() {
        if (!this.currentState.isBooked) {
            showToast('먼저 병원을 예약해 주세요.');
            this.navigateTo('hospital-pick');
            return;
        }

        this.currentState.telecareCallState = 'active';
        this.updateTelecareScreen();

        // 5초 진료 시뮬레이션 카운트다운 타이머 시작
        let secondsLeft = 5;
        if (this.callTimerDisplay) this.callTimerDisplay.innerText = `00:05`;
        
        const countdown = setInterval(() => {
            secondsLeft--;
            if (this.callTimerDisplay) this.callTimerDisplay.innerText = `00:0${secondsLeft}`;
            
            if (secondsLeft <= 0) {
                clearInterval(countdown);
                this.completeConsultation();
            }
        }, 1000);

        this.currentState.activeCountdown = countdown;
    }

    // 비대면 화상 진료 정상 또는 수동 종료 처리
    endTelecareConsultation(isCancelledByUser = false) {
        if (this.currentState.activeCountdown) {
            clearInterval(this.currentState.activeCountdown);
        }
        if (isCancelledByUser) {
            showToast('진료 통화를 취소했어요.');
            this.currentState.telecareCallState = 'waiting';
            this.updateTelecareScreen();
        }
    }

    toggleMicState(btn) {
        if (!btn) return;
        const isMuted = btn.classList.toggle('muted');
        if (isMuted) {
            btn.style.color = '#fa5252';
            btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 11a6.9 6.9 0 0 1-2.18 5m-5.4 1.7A6.96 6.96 0 0 1 5 12v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`;
            btn.setAttribute('title', '마이크 켜기');
        } else {
            btn.style.color = '#ffffff';
            btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`;
            btn.setAttribute('title', '마이크 음소거');
        }
    }

    toggleCamState(btn) {
        if (!btn) return;
        const isCamOff = btn.classList.toggle('cam-off');
        if (isCamOff) {
            btn.style.color = '#fa5252';
            btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10l-2.73-1.95M1 1l22 22"/></svg>`;
            btn.setAttribute('title', '카메라 켜기');
        } else {
            btn.style.color = '#ffffff';
            btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>`;
            btn.setAttribute('title', '카메라 끄기');
        }
    }

    // 진료 완료 처리 공통 로직
    completeConsultation() {
        if (!this.currentState.isBooked || this.currentState.telecareCallState === 'finished') return;
        if (this.currentState.consultationType === 'inperson' && !this.currentState.consultationStartedAt) {
            showToast('예약일로 이동해 진료를 시연해 주세요.');
            return;
        }
        this.exitRecordView();
        const member = this.currentState.bookedFamilyMember || this.currentState.activeFamilyMember;
        if (member !== this.currentState.activeFamilyMember) this.switchProfile(member);
        if (this.currentState.bookedSymptomResult) Object.assign(this.currentState, this.currentState.bookedSymptomResult);
        this.currentState.telecareCallState = 'finished';
        this.currentState.prescriptionUnlocked = true;
        
        // 05, 06, 07단계 요약 정보 세팅
        if (this.summaryDiseaseName) this.summaryDiseaseName.innerText = this.currentState.analyzedDisease;
        if (this.summaryConsultTypeBadge) {
            this.summaryConsultTypeBadge.innerText = this.currentState.consultationType === 'telecare' ? '비대면' : '대면';
            this.summaryConsultTypeBadge.className = this.currentState.consultationType === 'telecare' ? 'badge badge-complete' : 'badge';
        }
        if (this.summaryDiagnosisDesc) this.summaryDiagnosisDesc.innerText = this.currentState.analyzedReason;

        // 홈 화면 최근 진료 기록 실시간 갱신 (진료 완료 시 반영)
        const today = new Date(this.currentState.consultationStartedAt || Date.now());
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
        const dayLabel = dayNames[today.getDay()];
        const formattedToday = `${yyyy}.${mm}.${dd} (${dayLabel})`;
        document.getElementById('summary-demo-note').textContent = `시연 기록 · 진료일 ${formattedToday}. 진료·처방 정보는 가상 예시예요.`;
        this.currentState.prescriptionId = this.currentState.prescriptionId.replace(/^Rx-\d{8}-/, `Rx-${yyyy}${mm}${dd}-`);
        if (this.rxSummaryIdText) this.rxSummaryIdText.innerText = `Rx No. ${this.currentState.prescriptionId}`;

        if (this.homeLogDate) {
            this.homeLogDate.innerText = formattedToday;
        }
        if (this.homeLogHospital) {
            this.homeLogHospital.innerText = this.currentState.bookedHospital || '연세가정의학과의원';
        }
        if (this.homeLogDept) {
            this.homeLogDept.innerText = `진료과: ${this.currentState.analyzedDept} • ${this.currentState.analyzedDisease}`;
        }
        
        const careGuideTitle = document.getElementById('care-guide-condition-title');
        if (careGuideTitle) {
            careGuideTitle.innerText = `${this.currentState.analyzedDisease} 환자를 위한 케어 가이드`;
        }
        
        // 시연에서는 진단명만으로 실제 복용량이나 회복 기간을 만들어 내지 않는다.
        if (this.summaryDosageMethod) this.summaryDosageMethod.innerText = '실제 복용·사용법은 처방전과 의료진의 안내를 확인하세요.';
        if (this.summaryDosageWarning) this.summaryDosageWarning.innerText = '시연용 정보예요. 실제 처방이나 약물 안전성 검사를 대신하지 않아요.';
        if (this.summaryRecoveryTime) this.summaryRecoveryTime.innerText = '개인 상태와 진료 결과에 따라 달라요.';

        // 진료 완료 결과를 현재 프로필의 최근 진료 기록으로 저장
        const activeProfile = this.currentState.familyProfiles[this.currentState.activeFamilyMember];
        if (activeProfile) {
            const completedRecord = {
                id: `${this.currentState.activeFamilyMember}-${Date.now()}`,
                date: formattedToday,
                appointmentDate: this.currentState.bookedDate,
                isDemo: true,
                hosp: this.currentState.bookedHospital || activeProfile.recentHosp || '진료기관',
                dept: `진료과: ${this.currentState.analyzedDept} • ${this.currentState.analyzedDisease}`,
                disease: this.currentState.analyzedDisease,
                diagDisease: this.currentState.analyzedDisease,
                diagDesc: this.currentState.analyzedReason || activeProfile.diagDesc || '',
                diagDosage: this.summaryDosageMethod?.innerText || activeProfile.diagDosage || '',
                diagWarning: this.summaryDosageWarning?.innerText || activeProfile.diagWarning || '',
                diagRecovery: this.summaryRecoveryTime?.innerText || activeProfile.diagRecovery || '',
                consultType: this.currentState.consultationType || 'inperson',
                doctor: this.currentState.bookedDoctor || ''
            };

            activeProfile.historyList = Array.isArray(activeProfile.historyList)
                ? activeProfile.historyList.filter(item => item.id !== completedRecord.id
                    && !(member === 'child' && (item.diagDisease || item.disease) === completedRecord.diagDisease))
                : [];
            activeProfile.historyList.unshift(completedRecord);
            activeProfile.historyCount = `총 ${activeProfile.historyList.length}건의 기록 있음`;
            activeProfile.recentDate = completedRecord.date;
            activeProfile.recentHosp = completedRecord.hosp;
            activeProfile.recentDept = completedRecord.dept;
            activeProfile.defaultDept = this.currentState.analyzedDept;
            activeProfile.defaultDisease = this.currentState.analyzedDisease;
            activeProfile.defaultReason = this.currentState.analyzedReason;
            activeProfile.diagDisease = completedRecord.diagDisease;
            activeProfile.diagDesc = completedRecord.diagDesc;
            activeProfile.diagDosage = completedRecord.diagDosage;
            activeProfile.diagWarning = completedRecord.diagWarning;
            activeProfile.diagRecovery = completedRecord.diagRecovery;
        }

        this.switchProfile(this.currentState.activeFamilyMember);

        // 약 배송 실시간 타임라인 애니메이션 시작
        this.startDeliveryTimelineSimulation();

        // 마이케어 이력 통계 업데이트
        if (this.mycareRxCount) this.mycareRxCount.innerText = '보관된 처방전 1건';
        if (this.mycareHistoryCount) this.mycareHistoryCount.innerText = '총 3건의 기록 있음';

        // 마이케어 맞춤 케어 가이드 실시간 업데이트
        this.updateCareGuideUI();

        // 복약 정보 홈 활성화
        const completedProfile = this.currentState.familyProfiles[this.currentState.activeFamilyMember];
        if (this.mycareHistoryCount && completedProfile) {
            this.mycareHistoryCount.innerText = completedProfile.historyCount || `총 ${completedProfile.historyList?.length || 0}건의 기록 있음`;
        }
        this.currentState.medicationActive = true;
        this.updateHomeHealthCard();

        // 오늘의 진료 요약 화면으로 네비게이션
        this.navigateTo('treatment-summary');
    }

    // 약 배송/수령 타임라인 업데이트 및 시뮬레이션
    startDeliveryTimelineSimulation() {
        if (this.currentState.deliveryTimer) {
            clearInterval(this.currentState.deliveryTimer);
        }

        // 배송 단계: 1: 접수, 2: 조제중, 3: 배송중/수령가능, 4: 배송완료/수령완료
        this.currentState.deliveryStep = 1;
        this.updateDeliveryUI();

        const timer = setInterval(() => {
            if (this.currentState.deliveryStep < 4) {
                this.currentState.deliveryStep++;
                this.updateDeliveryUI();
            } else {
                clearInterval(timer);
            }
        }, 1500); // 1.5초마다 단계 전진

        this.currentState.deliveryTimer = timer;
    }

    updateDeliveryUI() {
        const step = this.currentState.deliveryStep;
        const steps = ['receipt', 'preparing', 'delivering', 'completed'];
        
        // 단계 활성화/비활성화 비주얼 적용
        steps.forEach((sName, idx) => {
            // 요약 화면
            const elSum = document.getElementById(`sum-step-${sName}`);
            if (elSum) {
                if (idx < step) {
                    elSum.classList.add('active');
                    const dot = elSum.querySelector('.step-dot');
                    if (dot) dot.style.background = 'var(--color-primary)';
                } else {
                    elSum.classList.remove('active');
                    const dot = elSum.querySelector('.step-dot');
                    if (dot) dot.style.background = 'var(--border-color)';
                }
            }
            // 탭 화면
            const elTab = document.getElementById(`tab-step-${sName}`);
            if (elTab) {
                if (idx < step) {
                    elTab.classList.add('active');
                    const dot = elTab.querySelector('.step-dot');
                    if (dot) dot.style.background = 'var(--color-primary)';
                } else {
                    elTab.classList.remove('active');
                    const dot = elTab.querySelector('.step-dot');
                    if (dot) dot.style.background = 'var(--border-color)';
                }
            }
        });

        // 타임라인 연결 선 활성화/비활성화 적용
        for (let i = 1; i <= 3; i++) {
            // 요약 화면 선
            const lineSum = document.getElementById(`sum-line-${i}`);
            if (lineSum) {
                if (i < step) {
                    lineSum.style.background = 'var(--color-primary)';
                } else {
                    lineSum.style.background = 'var(--border-color)';
                }
            }
            // 탭 화면 선
            const lineTab = document.getElementById(`tab-line-${i}`);
            if (lineTab) {
                if (i < step) {
                    lineTab.style.background = 'var(--color-primary)';
                } else {
                    lineTab.style.background = 'var(--border-color)';
                }
            }
        }

        // 텍스트 매치
        const typeText = this.currentState.consultationType === 'telecare' ? '배송' : '수령';
        let statusText = '처방전 조제국 대기 중';
        let timeText = '-';
        let myCareText = '배송 정보 없음';

        if (step === 1) {
            statusText = '처방전 조제국 접수 완료';
            timeText = '약국에서 처방전을 수신하여 확인 중입니다.';
            myCareText = '처방 접수 완료';
        } else if (step === 2) {
            statusText = '약사 처방약 조제 중';
            timeText = '안전 지침에 따라 처방 항생제 등을 조제 중입니다.';
            myCareText = '처방약 조제 중';
        } else if (step === 3) {
            statusText = `처방약 실시간 ${typeText} 중`;
            timeText = this.currentState.consultationType === 'telecare' 
                ? '제휴 퀵 라이더가 지정하신 장소로 배달 중입니다.'
                : '조제가 완료되었습니다. 지금 약국에 내방하시면 즉시 수령 가능합니다.';
            myCareText = `${typeText} 진행 중`;
        } else if (step === 4) {
            statusText = `처방약 ${typeText} 완료`;
            timeText = this.currentState.consultationType === 'telecare'
                ? '지정 장소에 안전하게 배송이 완료되었습니다.'
                : '약국 수령이 정상 처리 완료되었습니다. 복용법에 맞게 투약하세요.';
            myCareText = `${typeText} 완료`;
        }

        if (this.summaryDeliveryStatusText) {
            this.summaryDeliveryStatusText.innerText = statusText;
            this.summaryDeliveryTimeText.innerText = timeText;
        }

        // 탭 화면 텍스트
        const tabStatusText = document.getElementById('tab-delivery-status-text');
        const tabTimeText = document.getElementById('tab-delivery-time-text');
        if (tabStatusText) tabStatusText.innerText = statusText;
        if (tabTimeText) tabTimeText.innerText = timeText;

        if (this.mycareDeliveryDesc) this.mycareDeliveryDesc.innerText = myCareText;

        // 홈 화면 실시간 배송 프로그레스 카드 업데이트
        const homeDeliveryCard = document.getElementById('home-delivery-card');
        const homeDeliveryProgressBar = document.getElementById('home-delivery-progress-bar');
        const homeDeliveryPercent = document.getElementById('home-delivery-progress-percent');
        const homeDeliveryDesc = document.getElementById('home-delivery-desc-text');
        const homeDeliveryBadge = document.getElementById('home-delivery-badge');
        
        if (homeDeliveryCard) {
            if ((this.currentState.prescriptionUnlocked || this.currentState.medicationActive)
                && this.currentState.bookedFamilyMember === this.currentState.activeFamilyMember) {
                homeDeliveryCard.classList.remove('hidden');
            } else {
                homeDeliveryCard.classList.add('hidden');
            }
        }
        
        if (homeDeliveryProgressBar && homeDeliveryPercent && homeDeliveryDesc && homeDeliveryBadge) {
            const percent = step * 25;
            homeDeliveryProgressBar.style.width = `${percent}%`;
            homeDeliveryPercent.innerText = `${percent}%`;
            homeDeliveryDesc.innerText = timeText;
            homeDeliveryBadge.innerText = statusText;
        }

        // 하단 고정 상자 텍스트 동적 업데이트
        const fixedTimeEl = document.getElementById('summary-delivery-fixed-time-text');
        if (fixedTimeEl) {
            if (step === 4) {
                fixedTimeEl.innerText = this.currentState.consultationType === 'telecare'
                    ? '배송 완료: 처방약이 지정 장소에 도착하였습니다.'
                    : '수령 완료: 약국 수령이 정상 처리 완료되었습니다.';
            } else {
                fixedTimeEl.innerText = this.currentState.consultationType === 'telecare'
                    ? '배송 예정: 오늘 21:00 이내 도착'
                    : '수령 예정: 조제 완료 후 약국 내방 수령';
            }
        }
    }

    // 07. 복약 안전 확인 약물 추가 제거 및 실시간 AI 판단
    addDrug(name) {
        // 중복 방지
        if (this.currentState.userDrugs.some(d => d.name === name)) {
            showToast('이미 등록한 약이에요.');
            return;
        }

        let type = name.includes('비타민') || name.includes('오메가') || name.includes('홍삼') || name.includes('즙') ? '영양제' : '의약품';
        let status = 'safe'; // 'safe', 'caution', 'spaced', 'consult'
        let feedback = '';

        if (name.includes('타이레놀')) {
            status = 'caution';
            feedback = '타이레놀 성분(아세트아미노펜)은 처방약과 겹칠 수 있어요. 복용 전에 약사에게 확인하세요.';
        } else if (name.includes('아스피린')) {
            status = 'consult';
            feedback = '아스피린은 일부 처방약과 함께 먹으면 출혈 위험이 커질 수 있어요. 복용 전에 의사·약사와 상의하세요.';
        } else if (name.includes('오메가3') || name.includes('오메가')) {
            status = 'caution';
            feedback = '처방약과 용량을 확인해야 함께 먹어도 되는지 알 수 있어요. 복용 전에 약사에게 물어보세요.';
        } else if (name.includes('비타민') || name.includes('종합비타민')) {
            status = 'spaced';
            feedback = '종합비타민의 미네랄은 일부 항생제 흡수를 방해할 수 있어요. 복용 간격은 약사에게 물어보세요.';
        } else if (name.includes('홍삼') || name.includes('즙')) {
            status = 'consult';
            feedback = '홍삼과 한약은 일부 처방약에 영향을 줄 수 있어요. 복용 전에 의사·약사와 상의하세요.';
        } else {
            status = 'caution';
            feedback = '이 약의 정보가 없어 확인할 수 없어요. 복용 전에 의사·약사에게 물어보세요.';
        }

        this.currentState.userDrugs.push({ name, type, status, feedback });
        this.renderDrugsList();
        this.evaluateSafetyCheckedResult();

        // 병용 금기 / 전문의 상담 필요(consult) 품목인 경우 경고 모달 강제 팝업
        if (status === 'consult') {
            if (this.safetyAlertModal && this.safetyAlertMessage) {
                this.safetyAlertMessage.innerText = feedback.replace('상담 권장: ', '');
                this.safetyAlertModal.classList.remove('hidden');
            }
        }
    }

    removeDrug(name) {
        this.currentState.userDrugs = this.currentState.userDrugs.filter(d => d.name !== name);
        this.renderDrugsList();
        this.evaluateSafetyCheckedResult();
    }

    renderDrugsList() {
        if (!this.registeredDrugsContainer) return;
        this.registeredDrugsContainer.innerHTML = '';

        if (this.currentState.userDrugs.length === 0) {
            this.registeredDrugsContainer.innerHTML = `<span class="fs-fs-caption c-text-secondary no-drugs-placeholder">등록된 약/영양제가 없습니다.</span>`;
            return;
        }

        this.currentState.userDrugs.forEach(drug => {
            const chip = document.createElement('span');
            chip.className = 'drug-chip';
            const label = document.createElement('span');
            label.textContent = drug.name;
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'btn-remove-drug';
            remove.setAttribute('aria-label', `${drug.name} 삭제`);
            remove.textContent = '×';
            remove.addEventListener('click', () => this.removeDrug(drug.name));
            chip.append(label, remove);
            this.registeredDrugsContainer.appendChild(chip);
        });
    }

    evaluateSafetyCheckedResult() {
        if (!this.aiSafetyResultBox) return;

        if (this.currentState.userDrugs.length === 0) {
            this.aiSafetyResultBox.classList.add('hidden');
            return;
        }

        this.aiSafetyResultBox.classList.remove('hidden');

        // 우선순위 consult > caution > spaced > safe
        let finalStatus = 'safe';
        if (this.currentState.userDrugs.some(d => d.status === 'consult')) {
            finalStatus = 'consult';
        } else if (this.currentState.userDrugs.some(d => d.status === 'caution')) {
            finalStatus = 'caution';
        } else if (this.currentState.userDrugs.some(d => d.status === 'spaced')) {
            finalStatus = 'spaced';
        }

        const matchDrug = this.currentState.userDrugs.find(d => d.status === finalStatus) || this.currentState.userDrugs[0];
        let label = '함께 복용 가능';
        if (finalStatus === 'caution') label = '복용 시 주의 필요';
        else if (finalStatus === 'spaced') label = '시간 간격 복용 권장';
        else if (finalStatus === 'consult') label = '전문의 상담 권장';

        this.aiSafetyResultBox.className = `ai-safety-result-box ${finalStatus}`;
        if (this.safetyResultBadge) this.safetyResultBadge.innerText = label;
        if (this.safetyResultBodyText) this.safetyResultBodyText.innerText = matchDrug.feedback;
    }

    // 마이케어: 건강 통계 차트 피벗 스위치
    switchChartMetric(metric) {
        this.currentState.activeChartMetric = metric;
        if (metric === 'bp') {
            this.pillBp.classList.add('active');
            this.pillSteps.classList.remove('active');
            this.activeChartLabel.innerText = '주간 혈압 변화 (mmHg)';
        } else {
            this.pillSteps.classList.add('active');
            this.pillBp.classList.remove('active');
            this.activeChartLabel.innerText = '주간 누적 걸음 수 (Steps)';
        }
        this.drawChart();
    }

    // HTML5 Canvas 기반 벡터 그래프 드로잉 엔진
    drawChart() {
        const canvas = document.getElementById('healthChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;

        // 클리어 캔버스
        ctx.clearRect(0, 0, w, h);

        const metric = this.currentState.activeChartMetric;
        const isWire = this.currentState.mode === 'wireframe';
        const isDark = this.currentState.theme === 'dark';

        // 텍스트 & 라인 컬러 팔레트 계산
        const textCol = isWire ? '#000000' : (isDark ? '#a6b0cf' : '#5a6e85');
        const gridCol = isWire ? '#cccccc' : (isDark ? '#2c3a54' : '#e2e8f0');
        const line1Col = isWire ? '#000000' : '#0f62fe'; // 혈압 수축기 or 걸음수
        const line2Col = isWire ? '#888888' : '#12b76a'; // 혈압 이완기

        // 1. 차트 레이아웃 마진 설정
        const paddingLeft = 32;
        const paddingRight = 12;
        const paddingTop = 15;
        const paddingBottom = 20;

        const chartWidth = w - paddingLeft - paddingRight;
        const chartHeight = h - paddingTop - paddingBottom;

        // 2. 격자 그리기
        ctx.lineWidth = 1;
        ctx.strokeStyle = gridCol;
        ctx.font = '9px Inter';
        ctx.fillStyle = textCol;

        const gridRows = 3;
        for (let i = 0; i <= gridRows; i++) {
            const y = paddingTop + (chartHeight / gridRows) * i;
            // 격자선
            ctx.beginPath();
            ctx.moveTo(paddingLeft, y);
            ctx.lineTo(w - paddingRight, y);
            ctx.stroke();

            // Y축 수치 라벨링
            let label = '';
            if (metric === 'bp') {
                label = Math.round(130 - (60 / gridRows) * i);
            } else {
                label = Math.round(12000 - (8000 / gridRows) * i);
            }
            ctx.fillText(label, 6, y + 3);
        }

        // X축 요일 라벨링
        const days = ['월', '화', '수', '목', '금', '토', '일'];
        const colWidth = chartWidth / (days.length - 1);
        ctx.textAlign = 'center';
        
        days.forEach((day, index) => {
            const x = paddingLeft + colWidth * index;
            ctx.fillText(day, x, h - 6);
        });

        // 3. 데이터 꺾은선 그리기
        ctx.lineWidth = isWire ? 2.5 : 3;

        if (metric === 'bp') {
            const data = this.chartData.bp;
            
            // 수축기(sys) 선 그리기
            ctx.strokeStyle = line1Col;
            ctx.beginPath();
            data.sys.forEach((val, idx) => {
                const x = paddingLeft + colWidth * idx;
                const ratio = (val - 70) / 60; // 70-130 범위 매핑
                const y = h - paddingBottom - chartHeight * ratio;
                if (idx === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.stroke();

            // 수축기 점 찍기
            data.sys.forEach((val, idx) => {
                const x = paddingLeft + colWidth * idx;
                const ratio = (val - 70) / 60;
                const y = h - paddingBottom - chartHeight * ratio;
                ctx.fillStyle = line1Col;
                ctx.beginPath();
                ctx.arc(x, y, 3.5, 0, Math.PI * 2);
                ctx.fill();
            });

            // 이완기(dia) 선 그리기
            ctx.strokeStyle = line2Col;
            ctx.beginPath();
            data.dia.forEach((val, idx) => {
                const x = paddingLeft + colWidth * idx;
                const ratio = (val - 70) / 60;
                const y = h - paddingBottom - chartHeight * ratio;
                if (idx === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.stroke();

            // 이완기 점 찍기
            data.dia.forEach((val, idx) => {
                const x = paddingLeft + colWidth * idx;
                const ratio = (val - 70) / 60;
                const y = h - paddingBottom - chartHeight * ratio;
                ctx.fillStyle = line2Col;
                ctx.beginPath();
                ctx.arc(x, y, 3.5, 0, Math.PI * 2);
                ctx.fill();
            });

        } else {
            // 걸음 수 (steps) 선 그리기
            const data = this.chartData.steps;
            ctx.strokeStyle = line1Col;
            ctx.beginPath();
            data.values.forEach((val, idx) => {
                const x = paddingLeft + colWidth * idx;
                const ratio = (val - 4000) / 8000; // 4000-12000 매핑
                const y = h - paddingBottom - chartHeight * ratio;
                if (idx === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.stroke();

            // 걸음수 점 찍기
            data.values.forEach((val, idx) => {
                const x = paddingLeft + colWidth * idx;
                const ratio = (val - 4000) / 8000;
                const y = h - paddingBottom - chartHeight * ratio;
                ctx.fillStyle = line1Col;
                ctx.beginPath();
                ctx.arc(x, y, 3.5, 0, Math.PI * 2);
                ctx.fill();
            });
        }
    }

    // 실제 지도 엔진 (Naver Maps / Leaflet) 동적 바인딩 및 마커 로딩
    initMap() {
        const simulatedMapEl = document.getElementById('simulated-map');
        if (!simulatedMapEl) return;

        simulatedMapEl.innerHTML = '<img class="d-block w-100pct h-100pct object-fit-cover" src="assets/map-area.perf.webp" alt="병원 추천 지도">';
        this.mapEngine = 'asset';
        this.map = null;
    }

    // 하버사인 식 기반 두 위경도 좌표간 직선 거리 계산 (m 단위 반환)
    calculateDistance(lat1, lon1, lat2, lon2) {
        const R = 6371e3; // 지구 반경 (m)
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                  Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }

    // 드래그된 내 위치 기준 모든 제휴병원 실시간 잔여 거리 재계산 및 리스트 텍스트 연동
    updateDistances(userLat, userLng) {
        this.hospitalsDb.forEach((hosp, idx) => {
            const dist = this.calculateDistance(userLat, userLng, hosp.lat, hosp.lng);
            let distText = '';
            if (dist < 1000) {
                distText = `${Math.round(dist)}m`;
            } else {
                distText = `${(dist / 1000).toFixed(1)}km`;
            }
            
            // 데이터셋 거리 업데이트
            hosp.distance = distText;

            // UI 거리 텍스트 즉시 갱신
            const card = document.getElementById(`hosp-${idx}`);
            if (card) {
                const distanceEl = card.querySelector('.distance');
                if (distanceEl) {
                    distanceEl.innerText = distText;
                }
            }
        });

        // 캡션 글 갱신
        const caption = document.querySelector('.map-user-caption');
        if (caption) {
            caption.innerText = '파란색 내 위치 마커를 드래그하면 병원 거리가 실시간 계산됩니다.';
        }
    }

    // 병원 추천 목록 실제 데이터 동적 정렬 정렬
    sortHospitals(criteria) {
        if (criteria === '가까운 거리순') {
            this.hospitalsDb.sort((a, b) => {
                const distA = parseFloat(a.distance);
                const unitA = a.distance.includes('km') ? 1000 : 1;
                const distB = parseFloat(b.distance);
                const unitB = b.distance.includes('km') ? 1000 : 1;
                return (distA * unitA) - (distB * unitB);
            });
        } else if (criteria === '평점 높은순') {
            this.hospitalsDb.sort((a, b) => {
                const ratingA = parseFloat(a.rating.replace(/[^0-9.]/g, ''));
                const ratingB = parseFloat(b.rating.replace(/[^0-9.]/g, ''));
                return ratingB - ratingA;
            });
        }
        
        // 정렬에 따라 UI 재생성
        this.renderHospitalCards();
    }

    // 제휴 병원 카드 리스트 UI 동적 드로잉 및 프리미엄 SVG 로고 렌더링
    renderHospitalCards() {
        const listContainer = document.getElementById('hospital-list');
        if (!listContainer) return;
        
        listContainer.innerHTML = '';
        
        this.hospitalsDb.forEach((hosp, idx) => {
            // 진료 및 불가 상태 분기
            const isClosed = hosp.name === '튼튼종합내과';
            const badgeClass = isClosed ? 'badge-disabled' : 'badge-complete';
            const badgeText = isClosed ? '진료종료' : '진료중';
            const cardClass = isClosed ? 'card hospital-card status-disabled' : 'card hospital-card';
            
            // 첫 번째 카드를 기본 활성
            const isActive = idx === 0 ? ' active' : '';
            const btnDisabled = isClosed ? 'disabled' : '';
            
            const cardHtml = `
                <div class="${cardClass}${isActive}" data-index="${idx}" id="hosp-${idx}" onclick="app.selectHospital(${idx})">
                    <div class="hosp-header">
                        <div class="hosp-info-text">
                            <div class="hosp-meta">
                                <span class="badge ${badgeClass}">${badgeText}</span>
                                <span class="distance">${hosp.distance}</span>
                            </div>
                            <h3 class="hosp-name">${hosp.name}</h3>
                            <p class="hosp-rating">${hosp.rating} (<span class="cur-pointer text-decoration-underline c-color-primary fw-700 hosp-reviews-trigger" onclick="event.stopPropagation(); app.showHospitalReviews(${idx})">리뷰 ${hosp.reviews}개</span>) • ${hosp.tag}</p>
                        </div>
                        <button type="button" class="hospital-favorite${hosp.favorite ? ' active' : ''}" aria-label="${hosp.name} 즐겨찾기" aria-pressed="${Boolean(hosp.favorite)}" onclick="event.stopPropagation(); app.toggleHospitalFavorite(${idx}, this)">
                            <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg>
                        </button>
                    </div>
                    <div class="d-flex gap-6px hosp-action">
                        <button class="flex-1 fs-fs-sub p-12px-2px btn-cta inline-cta ${btnDisabled}" onclick="event.stopPropagation(); app.bookHospitalWithType(${idx}, 'inperson')" ${isClosed ? 'disabled' : ''}>
                            ${isClosed ? '예약불가' : '대면 예약'}
                        </button>
                        <button class="flex-1 fs-fs-sub p-12px-2px btn-cta inline-cta btn-telecare-res ${btnDisabled}" onclick="event.stopPropagation(); app.bookHospitalWithType(${idx}, 'telecare')" ${isClosed ? 'disabled' : ''}>
                            ${isClosed ? '예약불가' : '비대면 예약'}
                        </button>
                    </div>
                </div>
            `;
            listContainer.insertAdjacentHTML('beforeend', cardHtml);
        });
        
        // 카드 갱신에 따라 현재 선택상태 하이라이트 복원
        this.selectHospital(this.currentState.selectedHospitalIndex);
    }

    // 시뮬레이터 전체 리셋 로직
    resetSimulator() {
        // 인터벌/배송 타이머 모두 소거
        if (this.currentState.deliveryTimer) clearInterval(this.currentState.deliveryTimer);
        if (this.currentState.activeCountdown) clearInterval(this.currentState.activeCountdown);
        if (this.telecareAutoConnectTimer1) {
            clearTimeout(this.telecareAutoConnectTimer1);
            this.telecareAutoConnectTimer1 = null;
        }
        if (this.telecareAutoConnectTimer2) {
            clearTimeout(this.telecareAutoConnectTimer2);
            this.telecareAutoConnectTimer2 = null;
        }

        // 초기 변수로 리셋
        this.currentState.analyzing = false;
        this.currentState.symptomInput = '';
        this.currentState.isBooked = false;
        this.currentState.telecareCallState = 'idle';
        this.currentState.prescriptionUnlocked = false;
        this.currentState.deliveryStep = 0;
        this.updateDeliveryUI();
        this.currentState.activeChartMetric = 'bp';
        this.currentState.consultationType = 'telecare';
        this.currentState.medicationActive = false;
        this.currentState.userDrugs = [];
        for (const profile of Object.values(this.currentState.familyProfiles)) profile.userDrugs = [];
        this.currentState.bookedFamilyMember = null;
        this.currentState.bookedSymptomResult = null;
        this.currentState.bookedDoctorIndex = 0;

        // DOM 요소 리셋
        this.inputSymptom.value = '';
        this.stateDefault.classList.remove('hidden');
        this.stateLoading.classList.add('hidden');
        this.stateResult.classList.add('hidden');
        this.stateUnsupported.classList.add('hidden');
        
        // 예약 모달 및 대면 지도 모달 리셋
        this.closeBookingModal();
        this.closeBookingDetailsModal();
        this.toggleDirectionsModal(false);

        // 복약 안전 리셋
        this.renderDrugsList();
        this.evaluateSafetyCheckedResult();
        if (this.drugAddForm) this.drugAddForm.classList.add('hidden');

        // 마이케어 텍스트 복구
        if (this.mycareRxCount) this.mycareRxCount.innerText = '보관된 처방전 0건';
        if (this.mycareHistoryCount) this.mycareHistoryCount.innerText = '총 2건의 기록 있음';
        if (this.mycareDeliveryDesc) this.mycareDeliveryDesc.innerText = '활성화된 배송 없음';

        this.updateCareGuideUI();

        // 최근 진료 기록 수정 리셋 (불필요 요소 제거 완료)

        // 필터 및 병원 카드 선택 리셋
        this.hospitalsDb[0].name = '하트서울내과의원';
        this.hospitalsDb[0].dept = '순환기내과';
        this.hospitalsDb[0].tag = '순환기 전문';
        this.hospitalsDb[0].waitTime = '2분';
        this.hospitalsDb[0].estimatedFee = '5,200원';
        
        this.hospitalsDb[1].name = '연세의학가정의학과';
        this.hospitalsDb[1].dept = '가정의학과';
        this.hospitalsDb[1].tag = '소아/청소년/가정의학';
        this.hospitalsDb[1].waitTime = '7분';
        this.hospitalsDb[1].estimatedFee = '4,800원';
        this.hospitalsDb.forEach(hospital => { hospital.favorite = false; });

        const btnToHospitals = document.getElementById('btn-to-hospitals');
        const emergencyCtaContainer = document.getElementById('emergency-cta-container');
        if (btnToHospitals) btnToHospitals.classList.remove('hidden');
        if (emergencyCtaContainer) emergencyCtaContainer.classList.add('hidden');

        this.sortHospitals('가까운 거리순'); // 정렬 리셋 및 카드 동적 재생성
        const filterSelect = document.querySelector('.filter-select');
        if (filterSelect) filterSelect.value = '가까운 거리순';

        this.selectHospital(0);
        this.updateTelecareScreen();

        // 지도 및 마커 원위치 리셋
        if (this.mapEngine === 'leaflet' && this.map) {
            const startLat = 37.5665;
            const startLng = 126.9780;
            if (this.userMarker) this.userMarker.setLatLng([startLat, startLng]);
            if (this.userPulse) this.userPulse.setLatLng([startLat, startLng]);
            this.map.setView([startLat, startLng], 14);
            this.updateDistances(startLat, startLng);
        } else if (this.mapEngine === 'naver' && this.map && typeof naver !== 'undefined') {
            const startLat = 37.5665;
            const startLng = 126.9780;
            if (this.userMarker) this.userMarker.setPosition(new naver.maps.LatLng(startLat, startLng));
            this.map.setCenter(new naver.maps.LatLng(startLat, startLng));
            this.map.setZoom(14);
            this.updateDistances(startLat, startLng);
        } else if (this.mapEngine === 'mock') {
            this.hospitalsDb[0].distance = '350m';
            this.hospitalsDb[1].distance = '820m';
            this.hospitalsDb[2].distance = '1.2km';
            
            const card0 = document.getElementById('hosp-0');
            const card1 = document.getElementById('hosp-1');
            const card2 = document.getElementById('hosp-2');
            if (card0) card0.querySelector('.distance').innerText = '350m';
            if (card1) card1.querySelector('.distance').innerText = '820m';
            if (card2) card2.querySelector('.distance').innerText = '1.2km';
            
            const caption = document.querySelector('.map-user-caption');
            if (caption) {
                caption.innerText = '파란색 내 위치 마커를 드래그하면 병원 거리가 실시간 계산됩니다.';
            }
            
            // SVG 마커 리셋
            const markerA = document.getElementById('marker-a');
            const markerB = document.getElementById('marker-b');
            if (markerA && markerB) {
                markerA.setAttribute('fill-opacity', '1');
                markerB.setAttribute('fill-opacity', '0.5');
                markerA.setAttribute('class', 'map-marker active');
                markerB.setAttribute('class', 'map-marker');
            }
        }

        // 1번 화면으로 복귀
        this.navigateTo('home');
        this.switchChartMetric('bp');

        // 프로필 탭 강제 본인 리셋
        this.switchProfile('self');

        showToast('시뮬레이션 환경이 초기상태로 정상 복원되었습니다.');
    }

    incrementHomeMetric(type) {
        if (this.currentState.medicationActive) return;

        const isSteps = type === 'steps';
        const value = document.getElementById(isSteps ? 'user-steps-val' : 'user-bp-val');
        const bar = document.getElementById(isSteps ? 'user-metric-bar-left' : 'user-metric-bar-right');
        const values = value?.textContent.replace(/,/g, '').match(/\d+(?:\.\d+)?/g)?.map(Number);
        if (!value || !bar || values?.length < 2) return;

        const next = Math.min(values[0] + (isSteps ? 200 : 0.2), values[1]);
        const profile = this.currentState.familyProfiles[this.currentState.activeFamilyMember];
        if (profile) {
            if (isSteps) profile.metricSteps = next;
            else profile.metricWater = next;
        }
        const format = number => isSteps ? Math.round(number).toLocaleString('ko-KR') : `${number.toFixed(1)}L`;
        value.innerHTML = `${format(next)}<span class="metric-target"> / ${format(values[1])}</span>`;
        bar.style.width = `${next / values[1] * 100}%`;

        const tip = document.getElementById('user-health-tip');
        if (tip && this.currentState.activeFamilyMember === 'self') {
            const remaining = isSteps ? `${Math.round(values[1] - next).toLocaleString('ko-KR')}걸음` : `${Math.round((values[1] - next) * 1000)}mL`;
            tip.textContent = tip.textContent.replace(isSteps ? /[\d,]+걸음/ : /\d+mL/, remaining);
        }
    }

    // 신규: 홈 화면 건강 상태 카드를 평소 상태(파랑) 및 복약 상태(초록)로 동적 전환
    updateHomeHealthCard() {
        const member = this.currentState.activeFamilyMember;
        const profile = this.currentState.familyProfiles[member];
        
        const card = document.getElementById('home-health-card');
        const badge = document.getElementById('user-avatar-badge');
        const labelText = document.getElementById('home-health-label-text');
        const stateValue = document.getElementById('user-health-state');
        
        // 신규 추가된 엘리먼트
        const scoreBadge = document.getElementById('user-health-score-badge');
        const scoreBar = document.getElementById('user-health-score-bar');
        const healthTip = document.getElementById('user-health-tip');
        const feedbackBox = document.getElementById('health-feedback-box');
        const feedbackTitle = document.getElementById('feedback-title');
        const barLeft = document.getElementById('user-metric-bar-left');
        const barRight = document.getElementById('user-metric-bar-right');
        const metricsRow = document.querySelector('#home-health-card .health-metrics-row');
        
        // 기존 엘리먼트 호환용 (혹시 참조될 경우 대비 안전 처리)
        const labelLeft = document.getElementById('home-metric-label-left');
        const valLeft = document.getElementById('user-steps-val');
        const labelRight = document.getElementById('home-metric-label-right');
        const valRight = document.getElementById('user-bp-val');
        
        const ctaBtn = document.getElementById('btn-start-symptom');
        const ctaSub = document.getElementById('btn-start-symptom-sub');
        const ctaIconWrapper = document.querySelector('#btn-start-symptom .btn-icon');
        
        // 모든 프로필에서 건강 카드의 강조 색상을 블루로 통일
        const themeColor = '#0f62fe';
        
        // 진료 후에도 홈 건강 카드는 초기 홈 화면과 동일한 기본 레이아웃을 유지한다.
        const isMedActive = false;

        // 멤버별 건강 점수 및 한 줄 조언 정보 정의
        let healthScore = 95;
        let healthTipText = '';
        let feedbackTitleText = '오늘의 건강 조언';

        if (member === 'self') {
            if (isMedActive) {
                healthScore = 98;
                healthTipText = '오늘의 복약을 완료했습니다. 편안한 저녁을 보내며 숙면을 취하세요. ';
                feedbackTitleText = '오늘의 복약 조언';
            } else {
                healthScore = 95;
                healthTipText = '목이 건조하지 않도록 물을 자주 마시고 충분히 휴식하세요.';
                feedbackTitleText = '오늘의 건강 조언';
            }
        } else if (member === 'child') {
            if (isMedActive) {
                healthScore = 78;
                healthTipText = '오후 1시 복약 예정입니다. 해열제 복용 간격을 준수해 주세요. ';
                feedbackTitleText = '오늘의 복약 조언';
            } else {
                healthScore = 72;
                healthTipText = '미열이 있으니 무리한 활동을 피하고 따뜻한 물을 자주 먹여주세요. ';
                feedbackTitleText = '오늘의 건강 조언';
            }
        } else if (member === 'mother') {
            if (isMedActive) {
                healthScore = 64;
                healthTipText = '오후 9시 혈압약 복용 예정입니다. 알람 시간에 맞춰 복용하세요. ';
                feedbackTitleText = '오늘의 복약 조언';
            } else {
                healthScore = 58;
                healthTipText = '혈압이 다소 높으니 나트륨 섭취를 줄이고 가벼운 스트레칭을 해주세요. ';
                feedbackTitleText = '오늘의 건강 조언';
            }
        }

        // 공통 UI 요소 갱신 (점수 배지, 프로그레스 바, 피드백 영역)
        if (scoreBadge) {
            scoreBadge.innerText = `${healthScore}점`;
            if (isMedActive) {
                scoreBadge.style.color = '#0f62fe';
                scoreBadge.style.background = 'rgba(15, 98, 254, 0.1)';
            } else {
                scoreBadge.style.color = themeColor;
                scoreBadge.style.background = `${themeColor}1a`; // 10% opacity
            }
        }
        if (scoreBar) {
            scoreBar.style.width = `${healthScore}%`;
            scoreBar.style.backgroundColor = isMedActive ? '#0f62fe' : themeColor;
        }
        if (healthTip) healthTip.innerText = healthTipText;
        if (feedbackTitle) feedbackTitle.innerText = feedbackTitleText;
        if (feedbackBox) {
            if (isMedActive) {
                feedbackBox.style.display = 'none';
                feedbackBox.style.borderLeftColor = '#28a745';
                feedbackBox.style.background = 'rgba(40, 167, 69, 0.04)';
            } else {
                feedbackBox.style.display = '';
                feedbackBox.style.borderLeftColor = themeColor;
                feedbackBox.style.background = `${themeColor}0a`; // 10% opacity
            }
        }

        // 건강 메트릭 레이블 및 데이터 정의
        let leftLabelText = '걸음 수';
        let leftValText = '';
        let leftBarWidth = '0%';
        let rightLabelText = '수분 섭취';
        let rightValText = '';
        let rightBarWidth = '0%';

        if (isMedActive) {
            leftLabelText = '남은 알약';
            rightLabelText = '복용 타이머';
            if (member === 'self') {
                leftValText = '0개 / 3정 복용';
                leftBarWidth = '100%';
                rightValText = '오후 8시 예정';
                rightBarWidth = '75%';
            } else if (member === 'child') {
                leftValText = '2개 / 3정 복용';
                leftBarWidth = '33%';
                rightValText = '오후 1시 예정';
                rightBarWidth = '45%';
            } else if (member === 'mother') {
                leftValText = '1정 / 1정 복용';
                leftBarWidth = '100%';
                rightValText = '오후 9시 예정';
                rightBarWidth = '85%';
            }
        } else {
            leftLabelText = '걸음 수';
            rightLabelText = '수분 섭취';
            const stepsValue = profile.metricSteps ?? 0;
            const waterValue = profile.metricWater ?? 0;
            const stepsTarget = 10000;
            const waterTarget = 2.0;
            if (member === 'self') {
                leftValText = `${Math.round(stepsValue).toLocaleString('ko-KR')} / ${stepsTarget.toLocaleString('ko-KR')}`;
                leftBarWidth = `${Math.min(stepsValue / stepsTarget * 100, 100)}%`;
                rightValText = `${waterValue.toFixed(1)}L / ${waterTarget.toFixed(1)}L`;
                rightBarWidth = `${Math.min(waterValue / waterTarget * 100, 100)}%`;
            } else if (member === 'child') {
                leftValText = `${Math.round(stepsValue).toLocaleString('ko-KR')} / ${stepsTarget.toLocaleString('ko-KR')}`;
                leftBarWidth = `${Math.min(stepsValue / stepsTarget * 100, 100)}%`;
                rightValText = `${waterValue.toFixed(1)}L / ${waterTarget.toFixed(1)}L`;
                rightBarWidth = `${Math.min(waterValue / waterTarget * 100, 100)}%`;
            } else if (member === 'mother') {
                leftValText = `${Math.round(stepsValue).toLocaleString('ko-KR')} / ${stepsTarget.toLocaleString('ko-KR')}`;
                leftBarWidth = `${Math.min(stepsValue / stepsTarget * 100, 100)}%`;
                rightValText = `${waterValue.toFixed(1)}L / ${waterTarget.toFixed(1)}L`;
                rightBarWidth = `${Math.min(waterValue / waterTarget * 100, 100)}%`;
            }
        }

        // 메트릭 UI 갱신
        if (labelLeft) labelLeft.innerText = leftLabelText;
        if (valLeft) {
            valLeft.innerHTML = leftValText.replace(/ \/ (.+)$/, '<span class="metric-target"> / $1</span>');
            valLeft.style.color = isMedActive ? '#0f62fe' : '#b45309';
        }
        if (barLeft) {
            barLeft.style.width = leftBarWidth;
            barLeft.style.backgroundColor = isMedActive ? '#0f62fe' : '#ff9f0a';
        }

        if (labelRight) labelRight.innerText = rightLabelText;
        if (valRight) {
            valRight.innerHTML = rightValText.replace(/ \/ (.+)$/, '<span class="metric-target"> / $1</span>');
            valRight.style.color = isMedActive ? '#0f62fe' : themeColor;
        }
        if (barRight) {
            barRight.style.width = rightBarWidth;
            barRight.style.backgroundColor = isMedActive ? '#0f62fe' : themeColor;
        }

        const iconLeft = document.getElementById('home-metric-icon-left');
        const iconRight = document.getElementById('home-metric-icon-right');
        if (iconLeft) iconLeft.hidden = isMedActive;
        if (iconRight) iconRight.hidden = isMedActive;
        if (metricsRow) metricsRow.style.display = isMedActive ? 'none' : '';
        
        if (isMedActive) {
            // 복약 활성화 상태 (초록색 테마)
            if (card) {
                card.style.borderColor = 'rgba(15, 98, 254, 0.2)';
                card.style.boxShadow = '0 4px 16px rgba(15, 98, 254, 0.08)';
            }
            if (badge) {
                badge.style.background = '#0f62fe';
                badge.innerHTML = '✓';
            }
            if (labelText) labelText.innerText = '오늘의 복약 계획';
            if (stateValue) {
                stateValue.innerText = profile.medPlan || '복용 완료';
                stateValue.style.color = '#0f62fe';
            }
            if (ctaBtn) {
                ctaBtn.style.background = '#0f62fe';
                ctaBtn.style.boxShadow = '0 4px 12px rgba(15, 98, 254, 0.2)';
            }
            if (ctaSub) ctaSub.innerText = '어디가 불편한지 알려 주세요';
            if (ctaIconWrapper) {
                ctaIconWrapper.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
            }
        } else {
            // 평소 상태 (파란색 및 각 프로필 고유 테마)
            if (card) {
                card.style.borderColor = 'var(--border-color)';
                card.style.boxShadow = 'none';
            }
            if (badge) {
                badge.style.background = themeColor;
                badge.innerHTML = '';
            }
            if (labelText) labelText.innerText = '오늘의 건강 상태';
            if (stateValue) {
                stateValue.innerText = profile.healthState;
                let stateColor = 'var(--color-primary)';
                if (profile.healthState.includes('주의')) stateColor = 'var(--color-danger)';
                else if (profile.healthState.includes('보통')) stateColor = 'var(--color-accent-hover)';
                stateValue.style.color = stateColor;
            }
            if (ctaBtn) {
                ctaBtn.style.background = themeColor;
                ctaBtn.style.boxShadow = `0 4px 12px ${themeColor}33`; // 20% opacity hex
            }
            if (ctaSub) ctaSub.innerText = '어디가 불편한지 알려 주세요';
            if (ctaIconWrapper) {
                ctaIconWrapper.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`;
            }
        }
    }

    // 신규: 가족 프로필 전환 핸들러
    switchProfile(member) {
        // 활성 알림 토스트 즉시 삭제
        const toast = document.querySelector('.health-notification-toast');
        if (toast) {
            toast.remove();
        }
        
        // 리뷰 모달 닫기
        this.closeReviewsModal();

        // 길찾기 모달 닫기
        this.toggleDirectionsModal(false);
        
        const previous = this.currentState.familyProfiles[this.currentState.activeFamilyMember];
        previous.userDrugs = this.currentState.userDrugs;
        this.currentState.activeFamilyMember = member;
        const profile = this.currentState.familyProfiles[member];
        profile.userDrugs ||= [];
        this.currentState.userDrugs = profile.userDrugs;
        this.renderDrugsList();
        this.evaluateSafetyCheckedResult();
        this.safetyAlertModal?.classList.add('hidden');
        if (member === 'self') {
            profile.medSchedule = '복용중 (1/2)';
            profile.medScheduleGenerated = true;
        } else if (!profile.medScheduleGenerated) {
            const total = Math.random() < 0.5 ? 2 : 3;
            const taken = Math.floor(Math.random() * (total + 1));
            profile.medSchedule = taken === total ? `복용 완료 (${taken}/${total})` : `복용 (${taken}/${total})`;
            profile.medScheduleGenerated = true;
        }
        const allergyValue = document.getElementById('mycare-allergy-value');
        const medScheduleValue = document.getElementById('mycare-med-schedule-value');
        if (allergyValue) allergyValue.innerText = profile.medAllergy || '-';
        if (medScheduleValue) medScheduleValue.innerText = profile.medSchedule || '-';
        
        // 1. 모달 내부 프로필 아이템 액티브 상태 변경 (넷플릭스 스타일)
        this.updateDeliveryUI();
        const items = document.querySelectorAll('.profile-modal-item');
        items.forEach(item => {
            item.classList.remove('active');
        });
        
        const activeItem = document.getElementById(`modal-profile-${member}`);
        if (activeItem) {
            activeItem.classList.add('active');
        }
        
        // 2. 홈 화면 건강 상태 카드 갱신 (이지은 이모지 연동)
        if (this.userAvatarPlaceholder) {
            this.userAvatarPlaceholder.innerHTML = `<img src="${profile.avatar}" alt="">`;
            this.userAvatarPlaceholder.style.background = profile.avatarBg;
        }
        if (this.userNameTitle) {
            this.userNameTitle.innerText = `${profile.name}`;
            this.userNameTitle.style.color = 'var(--text-primary)';
        }
        document.getElementById('home-family-relation').innerText = member === 'self' ? '본인' : member === 'mother' ? '엄마' : '아빠';
        const userDemo = document.getElementById('user-demographics');
        if (userDemo) {
            userDemo.innerText = profile.ageGenderBlood || '';
        }
        
        // [신규] 건강 상태 카드 평소/복약 테마 실시간 업데이트 적용
        this.updateHomeHealthCard();
        
        // [신규] 마이케어 사용자 정보 그리드 시스템 실시간 동기화
        const gridHeightWeight = document.getElementById('grid-height-weight');
        const gridBloodType = document.getElementById('grid-blood-type');
        const gridChronicDisease = document.getElementById('grid-chronic-disease');
        const gridRxCount = document.getElementById('grid-rx-count');
        
        if (gridHeightWeight) gridHeightWeight.innerText = profile.gridHeightWeight || '-';
        if (gridBloodType) gridBloodType.innerText = profile.gridBloodType || '-';
        if (gridChronicDisease) gridChronicDisease.innerText = profile.gridChronicDisease || '-';
        if (gridRxCount) gridRxCount.innerText = profile.gridRxCount || '-';
        
        // 3. AI 증상 및 결과 데이터 셋 초기화 (선택한 프로필의 기본 값 반영)
        this.currentState.analyzedDept = profile.defaultDept;
        this.currentState.analyzedDisease = profile.defaultDisease;
        this.currentState.analyzedReason = profile.defaultReason;
        this.currentState.analyzedDanger = member === 'mother' ? '주의' : (member === 'child' ? '보통' : '낮음');
        this.currentState.analyzedDangerScore = member === 'mother' ? 65 : (member === 'child' ? 45 : 30);
        this.filterHospitals(profile.defaultDept);

        // 4. 홈 화면 최근 진료 기록 카드 및 마이케어 과거 진료 내역 건수 갱신
        // 첫 카드도 '자세히 보기'로 열리는 기록(목록의 첫 기록, 최신순)과 같은 내용을 보여 준다.
        const primaryLog = profile.historyList?.[0];
        if (this.homeLogDate) {
            this.homeLogDate.innerText = primaryLog?.date || profile.recentDate;
        }
        if (this.homeLogHospital) {
            this.homeLogHospital.innerText = primaryLog?.hosp || profile.recentHosp;
        }
        if (this.homeLogDept) {
            this.homeLogDept.innerText = primaryLog?.dept || profile.recentDept;
        }
        const secondaryLog = profile.historyList?.[1];
        if (this.homeLogCardSecondary) {
            this.homeLogCardSecondary.hidden = !secondaryLog;
            this.homeLogCardSecondary.style.display = secondaryLog ? '' : 'none';
        }
        if (secondaryLog) {
            this.homeLogDateSecondary.innerText = secondaryLog.date;
            this.homeLogHospitalSecondary.innerText = secondaryLog.hosp;
            this.homeLogDeptSecondary.innerText = secondaryLog.dept;
        }
        const logDetailButtons = document.querySelectorAll('.log-card .text-btn');
        if (logDetailButtons[0] && profile.historyList?.[0]) {
            logDetailButtons[0].onclick = () => this.showHistoryDetail(profile.historyList[0].id);
        }
        if (logDetailButtons[1] && profile.historyList?.[1]) {
            logDetailButtons[1].onclick = () => this.showHistoryDetail(profile.historyList[1].id);
        }
        if (this.mycareHistoryCount) {
            this.mycareHistoryCount.innerText = profile.historyCount;
        }

        // 마이케어 프로필 헤더 실시간 동기화
        const mycareAvatar = document.getElementById('mycare-avatar');
        const mycareName = document.getElementById('mycare-name');
        const mycareInfo = document.getElementById('mycare-info');
        if (mycareAvatar) {
            mycareAvatar.innerHTML = `<img src="${profile.avatar}" alt="">`;
            mycareAvatar.style.background = profile.avatarBg;
        }
        if (mycareName) {
            mycareName.innerText = profile.name;
        }
        if (mycareInfo) {
            // 혈액형은 그리드 카드로 이관되었으므로 연령/성별 정보만 추출하여 표기
            mycareInfo.innerText = profile.ageGenderBlood.split('•')[0].trim();
        }

        // 5. 진료 기록 상세보기 화면 (오늘의 진료 요약) 데이터 동적 갱신
        document.getElementById('summary-demo-note').textContent = primaryLog?.isDemo
            ? `시연 기록 · 진료일 ${primaryLog.date}. 진료·처방 정보는 가상 예시예요.`
            : '진료·처방 정보는 시연용 예시이며 실제 의료 기록이 아니에요.';
        if (this.summaryConsultTypeBadge) {
            const telecare = primaryLog?.consultType === 'telecare';
            this.summaryConsultTypeBadge.innerText = telecare ? '비대면' : '대면';
            this.summaryConsultTypeBadge.className = telecare ? 'badge badge-complete' : 'badge';
        }
        if (this.summaryDiseaseName) {
            this.summaryDiseaseName.innerText = profile.diagDisease;
        }
        if (this.summaryDiagnosisDesc) {
            this.summaryDiagnosisDesc.innerText = profile.diagDesc;
        }
        if (this.summaryDosageMethod) {
            this.summaryDosageMethod.innerText = profile.diagDosage;
        }
        if (this.summaryDosageWarning) {
            this.summaryDosageWarning.innerText = profile.diagWarning;
        }
        if (this.summaryRecoveryTime) {
            this.summaryRecoveryTime.innerText = profile.diagRecovery;
        }

        // 마이케어 타임라인 렌더링
        this.renderMyCareTimeline();

        // 6. 선택 후 프로필 창 즉시 닫기
        this.closeProfileModal();
    }

    // 신규: 마이케어 진료 히스토리 타임라인 렌더링
    renderMyCareTimeline() {
        const profile = this.currentState.familyProfiles[this.currentState.activeFamilyMember];
        const timelineContainer = document.getElementById('mycare-history-timeline');
        if (!timelineContainer || !profile || !profile.historyList) return;
        
        timelineContainer.innerHTML = profile.historyList.map(item => `
            <div class="bg-bg-card bd-1px-solid-border-color r-12px p-12px d-flex items-flex-start gap-12px cur-pointer tr-v213 mb-2px timeline-card" onclick="app.showHistoryDetail('${item.id}')">
                <div class="timeline-dot-indicator" style="width: 8px; height: 8px; border-radius: 50%; background: ${profile.avatarBg.includes('rgba') ? profile.avatarBg.replace('0.08', '1') : 'var(--color-primary)'}; margin-top: 4px; flex-shrink: 0;"></div>
                <div class="flex-1 text-left d-flex dir-column gap-4px">
                    <div class="fs-fs-caption c-text-secondary fw-700">${item.date}</div>
                    <div class="fs-fs-label fw-800 c-text-primary m-1px-0">${item.hosp}</div>
                    <div class="fs-fs-caption c-text-secondary">${item.dept}</div>
                    <div style="margin-top: 4px; display: inline-block; background: ${profile.avatarBg}; color: ${profile.avatarBg.includes('rgba') ? profile.avatarBg.replace('0.08', '1') : 'var(--color-primary)'}; font-size: var(--fs-caption); font-weight: 700; padding: 2px 8px; border-radius: 4px; width: fit-content;">
                        진단: ${item.disease}
                    </div>
                </div>
                <svg class="c-text-secondary align-self-center flex-shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg>
            </div>
        `).join('');
    }

    // 신규: 타임라인 상세 내역 보기 매핑
    showHistoryDetail(historyId) {
        const profile = this.currentState.familyProfiles[this.currentState.activeFamilyMember];
        if (!profile || !profile.historyList) return;
        
        const historyItem = profile.historyList.find(item => item.id === historyId);
        if (!historyItem) return;
        this.enterRecordView(historyItem);
    }

    // 지난 진료 기록 보기: 오늘 요약 화면을 기록용으로 바꿔 보여 주고, 나갈 때 오늘 요약을 되돌린다.
    get summaryRecordFields() {
        return ['summary-demo-note', 'summary-disease-name', 'summary-consult-type-badge', 'summary-diagnosis-desc',
            'summary-dosage-method', 'summary-dosage-warning', 'summary-recovery-time'];
    }

    enterRecordView(item) {
        const screen = document.getElementById('screen-treatment-summary');
        if (!screen) return;
        if (!this.recordView) {
            this.summarySnapshot = this.summaryRecordFields.map((id) => {
                const el = document.getElementById(id);
                return el ? [id, el.innerText, el.className] : null;
            }).filter(Boolean);
        }
        const from = this.recordView ? this.recordView.from : (this.currentState.activeScreen || 'home');
        this.recordView = { item, from: from === 'treatment-summary' || from === 'custom-care-guide' ? 'home' : from };

        const set = (el, text) => { if (el) el.innerText = text || '-'; };
        set(this.summaryDiseaseName, item.diagDisease || item.disease);
        set(this.summaryDiagnosisDesc, item.diagDesc);
        set(this.summaryDosageMethod, item.diagDosage);
        set(this.summaryDosageWarning, item.diagWarning);
        set(this.summaryRecoveryTime, item.diagRecovery);
        document.getElementById('summary-demo-note').textContent = `${item.isDemo ? '시연 기록' : '예시 진료 기록'} · 실제 의료 기록이 아니에요.`;
        if (this.summaryConsultTypeBadge) {
            const telecare = item.consultType === 'telecare';
            this.summaryConsultTypeBadge.innerText = telecare ? '비대면' : '대면';
            this.summaryConsultTypeBadge.className = telecare ? 'badge badge-complete' : 'badge';
        }
        let meta = document.getElementById('summary-record-meta');
        if (!meta) {
            meta = document.createElement('div');
            meta.id = 'summary-record-meta';
            meta.className = 'summary-record-meta';
            screen.querySelector('.diagnosis-result-card')?.append(meta);
        }
        const dept = (item.dept || '').replace(/^진료과:\s*/, '').split('•')[0].trim();
        meta.innerHTML = '';
        [['진료일', item.date], ['예약일', item.appointmentDate], ['병원', item.hosp], ['진료과', dept], ['담당 의사', (item.doctor || '').split(' (')[0]]]
            .filter(([, value]) => value)
            .forEach(([label, value]) => {
                const row = document.createElement('div');
                const k = document.createElement('span');
                const v = document.createElement('span');
                k.textContent = label;
                v.textContent = value;
                row.append(k, v);
                meta.appendChild(row);
            });
        screen.classList.add('is-record');
        const title = screen.querySelector('.app-title');
        if (title) title.innerText = '진료 기록';
        const rxLabel = screen.querySelector('.summary-dosage-card .card-header-small');
        if (rxLabel) rxLabel.innerText = '처방 내역';

        this.enteringRecordView = true;
        this.navigateTo('treatment-summary');
        this.enteringRecordView = false;
    }

    exitRecordView() {
        if (!this.recordView) return;
        (this.summarySnapshot || []).forEach(([id, text, className]) => {
            const el = document.getElementById(id);
            if (el) { el.innerText = text; el.className = className; }
        });
        const screen = document.getElementById('screen-treatment-summary');
        if (screen) {
            screen.classList.remove('is-record');
            const title = screen.querySelector('.app-title');
            if (title) title.innerText = '진료 요약';
            const rxLabel = screen.querySelector('.summary-dosage-card .card-header-small');
            if (rxLabel) rxLabel.innerText = '시연 처방 예시';
        }
        document.getElementById('summary-record-meta')?.remove();
        this.recordView = null;
        this.summarySnapshot = null;
    }

    // 요약 화면의 뒤로 가기: 기록 보기라면 들어온 화면(홈·마이 케어)으로, 아니면 홈으로.
    goBackFromSummary() {
        const target = this.recordView ? this.recordView.from : 'home';
        this.navigateTo(target);
    }

    // 신규: 프로필 모달 제어 함수
    openProfileModal() {
        if (this.familyProfileModal) {
            this.familyProfileModal.classList.remove('hidden');
        }
    }

    closeProfileModal() {
        if (this.familyProfileModal) {
            this.familyProfileModal.classList.add('hidden');
        }
    }

    // 신규: 병원 리뷰 모달 제어 및 렌더링
    showHospitalReviews(hospIdx) {
        const hosp = this.hospitalsDb[hospIdx];
        if (!hosp) return;
        
        const modal = document.getElementById('hospital-reviews-modal');
        const modalTitle = document.getElementById('reviews-modal-title');
        const listContainer = document.getElementById('reviews-list-container');
        
        if (!modal || !modalTitle || !listContainer) return;
        
        modalTitle.innerText = `${hosp.name} 리뷰`;
        
        if (hosp.reviewsList && hosp.reviewsList.length > 0) {
            listContainer.innerHTML = hosp.reviewsList.map(review => `
                <div class="bg-bg-dashboard p-12px r-10px bd-1px-solid-border-color d-flex dir-column gap-4px text-left">
                    <div class="d-flex justify-space-between items-center">
                        <span class="fs-fs-label fw-800 c-text-primary">${review.author}</span>
                        <span class="fs-fs-caption c-color-accent-hover">${review.rating}</span>
                    </div>
                    <p class="fs-fs-caption lh-lh-body c-text-secondary m-0">${review.content}</p>
                </div>
            `).join('');
        } else {
            listContainer.innerHTML = `<p class="fs-fs-label c-text-secondary text-center p-20px-0">등록된 리뷰가 없습니다.</p>`;
        }
        
        modal.classList.remove('hidden');
    }

    closeReviewsModal() {
        const modal = document.getElementById('hospital-reviews-modal');
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    // 신규: 프로필 이름 수정기능 핸들러
    editProfileName(member) {
        const profile = this.currentState.familyProfiles[member];
        if (!profile) return;

        const currentCleanName = profile.name.replace(' 님', '');
        const newName = prompt(`'${currentCleanName}'의 변경할 이름을 입력해주세요:`, currentCleanName);
        
        if (newName !== null && newName.trim() !== '') {
            const trimmedName = newName.trim();
            profile.name = trimmedName + ' 님';
            
            // 모달 안의 라벨 텍스트 업데이트 (연필 아이콘 유지)
            const relation = member === 'self' ? '본인' : (member === 'child' ? '아빠' : '엄마');
            const labelElement = document.querySelector(`#modal-profile-${member} span`);
            if (labelElement) {
                labelElement.innerHTML = `<span></span> <i class="edit-profile-name-btn" onclick="event.stopPropagation(); app.editProfileName('${member}')">수정</i>`;
                labelElement.firstElementChild.textContent = `${trimmedName} (${relation})`;
            }
            
            // 만약 현재 선택된 활성 프로필인 경우 홈 화면의 카드 이름 및 마이케어 프로필 이름도 갱신
            if (this.currentState.activeFamilyMember === member) {
                if (this.userNameTitle) {
                    this.userNameTitle.innerText = profile.name;
                    // 이름 텍스트 색상 동기화
                    let nameColor = '#0f62fe';
                    if (member === 'child') nameColor = '#12b76a';
                    else if (member === 'mother') nameColor = '#ae3ec9';
                    this.userNameTitle.style.color = nameColor;
                }
                
                const mycareName = document.getElementById('mycare-name');
                if (mycareName) {
                    mycareName.innerText = profile.name;
                }
                
                // 비대면 예약 티켓 내 환자명도 동기화
                const ticketPatient = document.getElementById('ticket-patient-name');
                if (ticketPatient) {
                    ticketPatient.innerText = trimmedName;
                }
            }
        }
    }

    // 신규: 홈화면 맞춤 알림 토스트 팝업 제어
    showHomeNotification() {
        const profile = this.currentState.familyProfiles[this.currentState.activeFamilyMember];
        if (!profile || !profile.notification) return;
        
        // 커스텀 토스트 알림 생성
        const toast = document.createElement('div');
        toast.className = 'health-notification-toast';
        toast.innerHTML = `
            <div class="toast-bell"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg></div>
            <div class="toast-body">
                <strong>${profile.name.replace(' 님', '')} 님의 소식</strong>
                <p>${profile.notification}</p>
            </div>
        `;
        
        // 아바타 배경색을 가져와 보더 포인트 컬러로 지정
        const borderCol = profile.avatarBg;
        toast.style.cssText = `
            position: absolute;
            top: 60px;
            left: 16px;
            right: 16px;
            background: var(--bg-card);
            border-left: 4px solid ${borderCol};
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
            padding: 12px 16px;
            border-radius: 8px;
            z-index: 3000;
            display: flex;
            align-items: center;
            gap: 12px;
            animation: toastSlideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        `;
        
        const container = document.getElementById('phone-screen-container');
        if (container) {
            const existing = container.querySelector('.health-notification-toast');
            if (existing) existing.remove();
            
            container.appendChild(toast);
            
            // 4초 후 제거 애니메이션 실행 (아무 입력 없을 시 자동 소멸)
            setTimeout(() => {
                toast.style.animation = 'toastSlideUp 0.3s ease forwards';
                setTimeout(() => toast.remove(), 300);
            }, 4000);
        }
    }

    // 신규: 설정 바텀시트 제어 함수
    openSettingsSheet() {
        // 저장하지 않고 닫았던 변경은 버리고, 마지막으로 저장한 값으로 다시 보여 준다.
        this.applySavedSettings();
        if (this.settingsBottomSheet) {
            this.settingsBottomSheet.classList.remove('hidden');
        }
    }

    get settingInputs() {
        return { sos: 'setting-sos-alert', drug: 'setting-drug-reminder', proxy: 'setting-proxy-booking' };
    }

    readSavedSettings() {
        try {
            return JSON.parse(localStorage.getItem('carepick-settings') || '{}') || {};
        } catch (error) {
            return {};
        }
    }

    applySavedSettings() {
        const saved = this.readSavedSettings();
        Object.entries(this.settingInputs).forEach(([key, id]) => {
            const input = document.getElementById(id);
            if (input) input.checked = typeof saved[key] === 'boolean' ? saved[key] : true;
        });
    }

    // 상태바 시계를 실제 현재 시각으로 맞춘다(아이폰처럼 시는 앞자리 0 없이).
    startStatusClock() {
        const el = document.querySelector('.status-time');
        if (!el) return;
        const tick = () => {
            const now = new Date();
            el.textContent = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
        };
        tick();
        clearInterval(this.statusClockTimer);
        this.statusClockTimer = setInterval(tick, 15000);
    }

    closeSettingsSheet() {
        if (this.settingsBottomSheet) {
            this.settingsBottomSheet.classList.add('hidden');
        }
    }

    saveSettings() {
        const values = {};
        Object.entries(this.settingInputs).forEach(([key, id]) => {
            const input = document.getElementById(id);
            if (input) values[key] = input.checked;
        });
        try {
            localStorage.setItem('carepick-settings', JSON.stringify(values));
        } catch (error) {
            // 저장소를 쓸 수 없는 환경(시크릿 창 등)에서는 이번 방문 동안만 유지된다.
        }
        // 팝업 설정 저장 안내 및 커스텀 토스트 메시지 노출
        const toast = document.createElement('div');
        toast.className = 'health-notification-toast';
        toast.innerHTML = `
            <div class="toast-bell"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></div>
            <div class="toast-body">
                <strong>저장 완료</strong>
                <p>알림 설정을 저장했어요.</p>
            </div>
        `;
        
        toast.style.cssText = `
            position: absolute;
            top: 60px;
            left: 16px;
            right: 16px;
            background: var(--bg-card);
            border-left: 4px solid var(--color-primary);
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
            padding: 12px 16px;
            border-radius: 8px;
            z-index: 3000;
            display: flex;
            align-items: center;
            gap: 12px;
            animation: toastSlideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        `;
        
        const container = document.getElementById('phone-screen-container');
        if (container) {
            const existing = container.querySelector('.health-notification-toast');
            if (existing) existing.remove();
            
            container.appendChild(toast);
            
            setTimeout(() => {
                toast.style.animation = 'toastSlideUp 0.3s ease forwards';
                setTimeout(() => toast.remove(), 300);
            }, 3000);
        }
        
        this.closeSettingsSheet();
    }
}

// 4. 앱 부트스트랩 기동
function showToast(message) {
    const host = document.getElementById('phone-screen-container');
    host.querySelector('.app-toast')?.remove();
    const toast = document.createElement('div');
    toast.className = 'app-toast';
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    host.append(toast);
    setTimeout(() => toast.remove(), 3200);
}

const app = new CarePickApp();
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});

// 케어픽105: 요약 카드를 숨긴 뒤에도 어떤 병의 가이드인지 보이도록, 화면 위 제목에 병명을 넣는다.
// 기존 코드가 바꾸는 숨은 제목(#care-guide-condition-title)을 따라 바뀐다.
document.addEventListener('DOMContentLoaded', () => {
    const source = document.getElementById('care-guide-condition-title');
    const header = document.querySelector('#screen-custom-care-guide .app-title');
    if (!source || !header) return;
    const sync = () => {
        const disease = source.textContent.trim().replace(/\s*환자를 위한 케어 가이드$/, '');
        const text = disease ? `${disease} 케어 가이드` : '맞춤 케어 가이드';
        if (header.textContent !== text) header.textContent = text;
        header.title = text;
    };
    new MutationObserver(sync).observe(source, { childList: true, characterData: true, subtree: true });
    sync();
});
