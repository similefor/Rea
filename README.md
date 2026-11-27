# 캔들데스크

트레이딩뷰처럼 쓰는 자체 차트 웹앱. 파일 하나(`index.html`)로 돌아가요.

**바로 열기:** https://similefor.github.io/rea/

## 기능
- 실시간 시세: 코인(Binance), 1분·5분·15분·1시간·4시간·일·주봉
- 과거 데이터: 차트를 왼쪽으로 넘기면 계속 더 불러옴
- 금·원유: 금은 PAXG(키 없이), 금 현물 XAU/USD·WTI 원유는 Twelve Data 무료 키 필요 (키는 브라우저에만 저장)
- 스크립트: Pine Script v5 일부 문법 (ta.sma/ema/rsi/macd/bb, plot, hline, plotshape, alertcondition 등)
- 알람: 가격·지표선 돌파/이탈/교차/크다/작다, 한 번만·봉마다·봉 마감 때, 켜기/끄기·편집·삭제

## 한계
- Pine의 if/for 블록, 함수 만들기, strategy, request.security 미지원
- 알람은 페이지가 열려 있을 때만 확인

차트 엔진: [Lightweight Charts](https://github.com/tradingview/lightweight-charts) (Apache-2.0)
