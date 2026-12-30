// 이 키는 브라우저에 그대로 노출됩니다. 퍼블릭 저장소에 올리기 전에 반드시 Google Cloud 콘솔에서
// 1) 애플리케이션 제한: 웹사이트(HTTP 리퍼러) → https://<사용자명>.github.io/*  (로컬 테스트용 http://localhost:*/* 추가 가능)
// 2) API 제한: Maps JavaScript API, Places API (New) 두 개만 허용
// 3) 결제 알림/예산 한도 설정
// 을 걸어 두세요. 제한이 없으면 누구나 이 키를 쓸 수 있어요.
window.GOOGLE_MAPS_API_KEY = "AIzaSyBBJkuKLY2z38ScDIZ9mWycZ8xttm2Mpsw";

// 선택: 클라우드 기반 지도 스타일의 Map ID. 비워두면 기본 데모 ID를 씁니다.
window.GOOGLE_MAPS_MAP_ID = "";

// 함께 편집(실시간 공유)용 Firebase Realtime Database 주소. 비워 두면 "일정 사본 링크"만 쓸 수 있어요.
// 예: "https://내프로젝트-default-rtdb.asia-southeast1.firebasedatabase.app"  (설정 방법은 README 참고)
window.FIREBASE_DB_URL = "https://osaka-39327-default-rtdb.asia-southeast1.firebasedatabase.app";
